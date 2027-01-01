import type {
  AirtimeRequest,
  CustomerValidationResponse,
  DataRequest,
  ElectricityRequest,
  InternetRequest,
  Transaction,
  TransactionDetailRow,
  TransactionType,
  TvRequest,
  ValidateInternetRequest,
  ValidateMeterRequest,
  ValidateMeterResponse,
  ValidateTvRequest,
} from '@campus-wallet/contracts';
import type { AppConfig } from '../../config/env.js';
import type { Db } from '../../db/db.js';
import { AppError } from '../../utils/errors.js';
import { formatKobo, MIN_AMOUNT_KOBO } from '../../utils/money.js';
import { authoriseMoneyAction } from '../auth/pin.js';
import { requestHash, runIdempotent } from '../ledger/idempotency.js';
import {
  assertMainBalance,
  ensureWalletAccounts,
  getSystemAccountId,
  getWalletBalance,
  postEntries,
  SYSTEM_ACCOUNTS,
} from '../ledger/ledger.js';
import { createTransaction, toTransaction } from '../ledger/transactions.js';
import { addNotification } from '../notifications/notifications.js';
import { digitsOnly, isPhoneNG, toLocalPhone } from '../../utils/phone.js';
import {
  DATA_BUNDLES,
  DISCOS,
  INTERNET_PROVIDERS,
  METER_TYPES,
  NETWORKS,
  TV_PROVIDERS,
} from './catalogues.js';

/**
 * Airtime, data and bill payments.
 *
 * The provider is mocked (PAYMENTS_PROVIDER=mock). Rules and messages match the mobile
 * test mode. All provider calls stay in the backend. When Paga is integrated, this
 * service calls the provider boundary instead of the mock rules.
 */

export interface PaymentsServiceDeps {
  db: Db;
  config: AppConfig;
}

const MIN_AIRTIME_KOBO = 5_000; // ₦50

async function testCustomerName(db: Db, userId: string): Promise<string> {
  const result = await db.query<{ full_name: string }>('SELECT full_name FROM users WHERE id = $1', [userId]);
  const name = result.rows[0]?.full_name ?? 'Test Customer';
  return `${name.toUpperCase()} (TEST)`;
}

function validateMeterValues(input: ValidateMeterRequest): { disco: { id: string; label: string }; meter: string } {
  const disco = DISCOS.find((item) => item.id === input.discoId);
  if (!disco) throw new AppError(422, 'VALIDATION_ERROR', 'Select your electricity provider.');
  const meter = digitsOnly(input.meterNumber);
  if (!/^\d{10,13}$/.test(meter)) {
    throw new AppError(422, 'VALIDATION_ERROR', 'Enter a valid meter number (10 to 13 digits).');
  }
  if (meter.endsWith('0000')) {
    throw new AppError(
      422,
      'METER_NOT_FOUND',
      'Meter number was not found for this provider. (Test rule: numbers ending in 0000 fail.)',
    );
  }
  return { disco, meter };
}

function findTvProvider(providerId: string) {
  const provider = TV_PROVIDERS.find((item) => item.id === providerId);
  if (!provider) throw new AppError(422, 'VALIDATION_ERROR', 'Select your TV provider.');
  return provider;
}

function findInternetProvider(providerId: string) {
  const provider = INTERNET_PROVIDERS.find((item) => item.id === providerId);
  if (!provider) throw new AppError(422, 'VALIDATION_ERROR', 'Select your internet provider.');
  return provider;
}

function validateTvCard(providerId: string, rawCard: string): { provider: (typeof TV_PROVIDERS)[number]; card: string } {
  const provider = findTvProvider(providerId);
  const card = digitsOnly(rawCard);
  if (!/^\d{10,12}$/.test(card)) {
    throw new AppError(422, 'VALIDATION_ERROR', 'Enter a valid smart card number (10 to 12 digits).');
  }
  if (card.endsWith('0000')) {
    throw new AppError(
      422,
      'CUSTOMER_NOT_FOUND',
      'Smart card number was not found for this provider. (Test rule: numbers ending in 0000 fail.)',
    );
  }
  return { provider, card };
}

function validateInternetCustomer(providerId: string, rawCustomerId: string): { provider: (typeof INTERNET_PROVIDERS)[number]; customerId: string } {
  const provider = findInternetProvider(providerId);
  const customerId = rawCustomerId.trim().toUpperCase();
  if (!/^[A-Za-z0-9-]{6,20}$/.test(customerId)) {
    throw new AppError(422, 'VALIDATION_ERROR', 'Enter a valid customer ID (6 to 20 letters or numbers).');
  }
  if (customerId.endsWith('0000')) {
    throw new AppError(
      422,
      'CUSTOMER_NOT_FOUND',
      'Customer ID was not found for this provider. (Test rule: IDs ending in 0000 fail.)',
    );
  }
  return { provider, customerId };
}

export function createPaymentsService({ db, config }: PaymentsServiceDeps) {
  const simulated = config.paymentsProvider === 'mock';

  async function debitMainAndCreate(
    tx: Db,
    userId: string,
    input: {
      type: TransactionType;
      title: string;
      amountKobo: number;
      counterpartyName?: string;
      remark?: string;
      details: TransactionDetailRow[];
      minKobo?: number;
      tooSmallMessage?: string;
    },
  ): Promise<Transaction> {
    const minKobo = input.minKobo ?? MIN_AMOUNT_KOBO;
    if (!Number.isInteger(input.amountKobo) || input.amountKobo < minKobo) {
      throw new AppError(422, 'VALIDATION_ERROR', input.tooSmallMessage ?? 'The amount is too small.');
    }
    const accounts = await ensureWalletAccounts(tx, userId);
    const balance = await getWalletBalance(tx, userId);
    assertMainBalance(balance.mainKobo, input.amountKobo);
    const settlement = await getSystemAccountId(tx, SYSTEM_ACCOUNTS.providerSettlement);

    const row = await createTransaction(tx, {
      userId,
      type: input.type,
      direction: 'out',
      title: input.title,
      status: 'completed',
      statusNote: simulated ? 'Completed (test)' : 'Completed',
      amountKobo: input.amountKobo,
      wallet: 'main',
      counterpartyName: input.counterpartyName,
      remark: input.remark,
      details: input.details,
      simulated,
    });
    await postEntries(tx, row.id, [
      { accountId: accounts.main.id, direction: 'debit', amountKobo: input.amountKobo },
      { accountId: settlement, direction: 'credit', amountKobo: input.amountKobo },
    ]);
    await addNotification(tx, {
      userId,
      title: 'Payment successful',
      body: `${formatKobo(input.amountKobo)} paid for ${input.title}.`,
      kind: 'transaction',
      transactionId: row.id,
    });
    return toTransaction(row);
  }

  async function validateMeterFor(tx: Db, userId: string, input: ValidateMeterRequest): Promise<ValidateMeterResponse> {
    const { disco, meter } = validateMeterValues(input);
    return { customerName: await testCustomerName(tx, userId), discoId: disco.id, meterNumber: meter };
  }

  return {
    async buyAirtime(input: AirtimeRequest, userId: string, headerKey?: string): Promise<Transaction> {
      const hash = requestHash({
        network: input.network,
        phone: input.phone.trim(),
        amountKobo: input.amountKobo,
      });
      return runIdempotent(db, userId, headerKey, hash, async (tx) => {
        await authoriseMoneyAction(tx, userId, { pin: input.pin, authMethod: 'pin', allowTestBiometric: false });
        const network = NETWORKS.find((item) => item.id === input.network);
        if (!network) throw new AppError(422, 'VALIDATION_ERROR', 'Select a network.');
        if (!isPhoneNG(input.phone)) throw new AppError(422, 'VALIDATION_ERROR', 'Enter a valid Nigerian phone number.');
        if (input.amountKobo < MIN_AIRTIME_KOBO) throw new AppError(422, 'VALIDATION_ERROR', 'Minimum airtime is ₦50.');
        const phone = toLocalPhone(input.phone);
        return debitMainAndCreate(tx, userId, {
          type: 'airtime',
          title: `Airtime · ${network.name}`,
          amountKobo: input.amountKobo,
          counterpartyName: phone,
          details: [
            { label: 'Network', value: network.name },
            { label: 'Phone number', value: phone },
          ],
          minKobo: MIN_AIRTIME_KOBO,
          tooSmallMessage: 'Minimum airtime is ₦50.',
        });
      });
    },

    async buyData(input: DataRequest, userId: string, headerKey?: string): Promise<Transaction> {
      const hash = requestHash({
        network: input.network,
        phone: input.phone.trim(),
        bundleId: input.bundleId,
      });
      return runIdempotent(db, userId, headerKey, hash, async (tx) => {
        await authoriseMoneyAction(tx, userId, { pin: input.pin, authMethod: 'pin', allowTestBiometric: false });
        if (!isPhoneNG(input.phone)) throw new AppError(422, 'VALIDATION_ERROR', 'Enter a valid Nigerian phone number.');
        const bundle = DATA_BUNDLES.find((item) => item.id === input.bundleId);
        if (!bundle || bundle.network !== input.network) {
          throw new AppError(422, 'VALIDATION_ERROR', 'Select a data bundle for this network.');
        }
        const phone = toLocalPhone(input.phone);
        return debitMainAndCreate(tx, userId, {
          type: 'data',
          title: `Data · ${bundle.network} ${bundle.size}`,
          amountKobo: bundle.priceKobo,
          counterpartyName: phone,
          details: [
            { label: 'Network', value: bundle.network },
            { label: 'Phone number', value: phone },
            { label: 'Bundle', value: `${bundle.size} · ${bundle.validity}` },
          ],
        });
      });
    },

    async validateMeter(userId: string, input: ValidateMeterRequest): Promise<ValidateMeterResponse> {
      return db.transaction((tx) => validateMeterFor(tx, userId, input));
    },

    async payElectricity(input: ElectricityRequest, userId: string, headerKey?: string): Promise<Transaction> {
      const hash = requestHash({
        discoId: input.discoId,
        meterNumber: input.meterNumber,
        meterType: input.meterType,
        amountKobo: input.amountKobo,
        phone: input.phone,
      });
      return runIdempotent(db, userId, headerKey, hash, async (tx) => {
        await authoriseMoneyAction(tx, userId, { pin: input.pin, authMethod: 'pin', allowTestBiometric: false });
        const meter = await validateMeterFor(tx, userId, input);
        const disco = DISCOS.find((item) => item.id === input.discoId);
        if (!disco) throw new AppError(422, 'VALIDATION_ERROR', 'Select your electricity provider.');
        return debitMainAndCreate(tx, userId, {
          type: 'electricity',
          title: `Electricity · ${disco.label}`,
          amountKobo: input.amountKobo,
          counterpartyName: meter.customerName,
          details: [
            { label: 'Provider', value: disco.label },
            { label: 'Meter number', value: meter.meterNumber },
            { label: 'Meter type', value: METER_TYPES[input.meterType] },
            { label: 'Customer', value: meter.customerName },
          ],
        });
      });
    },

    async validateTvCustomer(userId: string, input: ValidateTvRequest): Promise<CustomerValidationResponse> {
      const { provider, card } = validateTvCard(input.providerId, input.smartCardNumber);
      return { customerName: await testCustomerName(db, userId), reference: `${provider.label} · ${card}` };
    },

    async payTv(input: TvRequest, userId: string, headerKey?: string): Promise<Transaction> {
      const hash = requestHash({
        providerId: input.providerId,
        smartCardNumber: input.smartCardNumber,
        planId: input.planId,
      });
      return runIdempotent(db, userId, headerKey, hash, async (tx) => {
        await authoriseMoneyAction(tx, userId, { pin: input.pin, authMethod: 'pin', allowTestBiometric: false });
        const { provider, card } = validateTvCard(input.providerId, input.smartCardNumber);
        const plan = provider.plans.find((item) => item.id === input.planId);
        if (!plan) throw new AppError(422, 'VALIDATION_ERROR', 'Select a subscription plan.');
        const customerName = await testCustomerName(tx, userId);
        return debitMainAndCreate(tx, userId, {
          type: 'tv',
          title: `${provider.label} · ${plan.label}`,
          amountKobo: plan.priceKobo,
          counterpartyName: customerName,
          details: [
            { label: 'Provider', value: provider.label },
            { label: 'Smart card number', value: card },
            { label: 'Plan', value: `${plan.label}${plan.hint ? ` · ${plan.hint}` : ''}` },
            { label: 'Customer', value: customerName },
          ],
        });
      });
    },

    async validateInternetCustomer(userId: string, input: ValidateInternetRequest): Promise<CustomerValidationResponse> {
      const { provider, customerId } = validateInternetCustomer(input.providerId, input.customerId);
      return { customerName: await testCustomerName(db, userId), reference: `${provider.label} · ${customerId}` };
    },

    async payInternet(input: InternetRequest, userId: string, headerKey?: string): Promise<Transaction> {
      const hash = requestHash({
        providerId: input.providerId,
        customerId: input.customerId.trim().toUpperCase(),
        planId: input.planId,
      });
      return runIdempotent(db, userId, headerKey, hash, async (tx) => {
        await authoriseMoneyAction(tx, userId, { pin: input.pin, authMethod: 'pin', allowTestBiometric: false });
        const { provider, customerId } = validateInternetCustomer(input.providerId, input.customerId);
        const plan = provider.plans.find((item) => item.id === input.planId);
        if (!plan) throw new AppError(422, 'VALIDATION_ERROR', 'Select a plan.');
        const customerName = await testCustomerName(tx, userId);
        return debitMainAndCreate(tx, userId, {
          type: 'internet',
          title: `${provider.label} · ${plan.label}`,
          amountKobo: plan.priceKobo,
          counterpartyName: customerName,
          details: [
            { label: 'Provider', value: provider.label },
            { label: 'Customer ID', value: customerId },
            { label: 'Plan', value: `${plan.label}${plan.hint ? ` · ${plan.hint}` : ''}` },
            { label: 'Customer', value: customerName },
          ],
        });
      });
    },
  };
}

export type PaymentsService = ReturnType<typeof createPaymentsService>;
