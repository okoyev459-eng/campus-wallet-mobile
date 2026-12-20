import { ApiError } from '@/api/client';
import {
  DATA_BUNDLES,
  DISCOS,
  INTERNET_PROVIDERS,
  MIN_AMOUNT_KOBO,
  NETWORKS,
  TV_PROVIDERS,
} from '@/constants/services';
import type {
  AirtimeRequest,
  CustomerValidationResponse,
  DataRequest,
  ElectricityRequest,
  InternetRequest,
  Transaction,
  TvRequest,
  ValidateInternetRequest,
  ValidateMeterRequest,
  ValidateMeterResponse,
  ValidateTvRequest,
} from '@/types/api';
import { digitsOnly, formatKobo } from '@/utils/format';
import {
  isCustomerId,
  isMeterNumber,
  isPhoneNG,
  isSmartCardNumber,
  toLocalPhone,
} from '@/utils/validation';
import { addMockNotification, assertMockPin, mockDb, mockDelay, newId, newReference, nowIso } from './mockDb';
import type { PaymentService } from '../types';

const TEST_CUSTOMER_NAME = 'CHINEDU OKAFOR (TEST)';

function debitMain(input: {
  amountKobo: number;
  type: Transaction['type'];
  title: string;
  details: Transaction['details'];
  counterpartyName?: string;
  remark?: string;
  statusNote?: string;
}): Transaction {
  if (!Number.isInteger(input.amountKobo) || input.amountKobo < MIN_AMOUNT_KOBO) {
    throw new ApiError('The amount is too small.', 422, 'VALIDATION_ERROR');
  }
  if (input.amountKobo > mockDb.wallet.mainKobo) {
    throw new ApiError('Insufficient wallet balance.', 422, 'INSUFFICIENT_FUNDS');
  }
  const createdAt = nowIso();
  mockDb.wallet = {
    ...mockDb.wallet,
    mainKobo: mockDb.wallet.mainKobo - input.amountKobo,
    updatedAt: createdAt,
  };
  const tx: Transaction = {
    id: newId('txn'),
    reference: newReference(),
    type: input.type,
    direction: 'out',
    title: input.title,
    status: 'completed',
    statusNote: input.statusNote ?? 'Completed',
    amountKobo: input.amountKobo,
    feeKobo: 0,
    createdAt,
    wallet: 'main',
    counterpartyName: input.counterpartyName,
    remark: input.remark,
    details: input.details,
    simulated: true,
  };
  mockDb.transactions.unshift(tx);
  addMockNotification({
    title: 'Payment successful',
    body: `${formatKobo(tx.amountKobo)} paid for ${input.title}.`,
    kind: 'transaction',
    transactionId: tx.id,
  });
  return { ...tx };
}

function validateMeterSync(request: ValidateMeterRequest): ValidateMeterResponse {
  const disco = DISCOS.find((d) => d.id === request.discoId);
  if (!disco) throw new ApiError('Select your electricity provider.', 422, 'VALIDATION_ERROR');
  const meter = digitsOnly(request.meterNumber);
  if (!isMeterNumber(meter)) throw new ApiError('Enter a valid meter number (10 to 13 digits).', 422, 'VALIDATION_ERROR');
  if (meter.endsWith('0000')) {
    throw new ApiError('Meter number was not found for this provider. (Test rule: numbers ending in 0000 fail.)', 422, 'METER_NOT_FOUND');
  }
  return { customerName: TEST_CUSTOMER_NAME, discoId: disco.id, meterNumber: meter };
}

function findTvProvider(providerId: string) {
  const provider = TV_PROVIDERS.find((p) => p.id === providerId);
  if (!provider) throw new ApiError('Select your TV provider.', 422, 'VALIDATION_ERROR');
  return provider;
}

function findInternetProvider(providerId: string) {
  const provider = INTERNET_PROVIDERS.find((p) => p.id === providerId);
  if (!provider) throw new ApiError('Select your internet provider.', 422, 'VALIDATION_ERROR');
  return provider;
}

export const mockPaymentService: PaymentService = {
  async buyAirtime(request: AirtimeRequest): Promise<Transaction> {
    await mockDelay(650);
    assertMockPin(request.pin);
    const network = NETWORKS.find((n) => n.id === request.network);
    if (!network) throw new ApiError('Select a network.', 422, 'VALIDATION_ERROR');
    if (!isPhoneNG(request.phone)) throw new ApiError('Enter a valid Nigerian phone number.', 422, 'VALIDATION_ERROR');
    if (request.amountKobo < 5000) throw new ApiError('Minimum airtime is ₦50.', 422, 'VALIDATION_ERROR');
    const phone = toLocalPhone(request.phone);
    return debitMain({
      amountKobo: request.amountKobo,
      type: 'airtime',
      title: `Airtime · ${network.name}`,
      counterpartyName: phone,
      details: [
        { label: 'Network', value: network.name },
        { label: 'Phone number', value: phone },
      ],
      statusNote: 'Completed (test)',
    });
  },

  async buyData(request: DataRequest): Promise<Transaction> {
    await mockDelay(650);
    assertMockPin(request.pin);
    if (!isPhoneNG(request.phone)) throw new ApiError('Enter a valid Nigerian phone number.', 422, 'VALIDATION_ERROR');
    const bundle = DATA_BUNDLES.find((b) => b.id === request.bundleId);
    if (!bundle || bundle.network !== request.network) {
      throw new ApiError('Select a data bundle for this network.', 422, 'VALIDATION_ERROR');
    }
    const phone = toLocalPhone(request.phone);
    return debitMain({
      amountKobo: bundle.priceKobo,
      type: 'data',
      title: `Data · ${bundle.network} ${bundle.size}`,
      counterpartyName: phone,
      details: [
        { label: 'Network', value: bundle.network },
        { label: 'Phone number', value: phone },
        { label: 'Bundle', value: `${bundle.size} · ${bundle.validity}` },
      ],
      statusNote: 'Completed (test)',
    });
  },

  async validateMeter(request: ValidateMeterRequest): Promise<ValidateMeterResponse> {
    await mockDelay();
    return validateMeterSync(request);
  },

  async payElectricity(request: ElectricityRequest): Promise<Transaction> {
    await mockDelay(650);
    assertMockPin(request.pin);
    const meter = validateMeterSync(request);
    const disco = DISCOS.find((d) => d.id === request.discoId);
    if (!disco) throw new ApiError('Select your electricity provider.', 422, 'VALIDATION_ERROR');
    return debitMain({
      amountKobo: request.amountKobo,
      type: 'electricity',
      title: `Electricity · ${disco.label}`,
      counterpartyName: meter.customerName,
      details: [
        { label: 'Provider', value: disco.label },
        { label: 'Meter number', value: meter.meterNumber },
        { label: 'Meter type', value: request.meterType === 'PREPAID' ? 'Prepaid' : 'Postpaid' },
        { label: 'Customer', value: meter.customerName },
      ],
      statusNote: 'Completed (test)',
    });
  },

  async validateTvCustomer(request: ValidateTvRequest): Promise<CustomerValidationResponse> {
    await mockDelay();
    const provider = findTvProvider(request.providerId);
    const card = digitsOnly(request.smartCardNumber);
    if (!isSmartCardNumber(card)) {
      throw new ApiError('Enter a valid smart card number (10 to 12 digits).', 422, 'VALIDATION_ERROR');
    }
    if (card.endsWith('0000')) {
      throw new ApiError('Smart card number was not found for this provider. (Test rule: numbers ending in 0000 fail.)', 422, 'CUSTOMER_NOT_FOUND');
    }
    return { customerName: TEST_CUSTOMER_NAME, reference: `${provider.label} · ${card}` };
  },

  async payTv(request: TvRequest): Promise<Transaction> {
    await mockDelay(650);
    assertMockPin(request.pin);
    const provider = findTvProvider(request.providerId);
    const card = digitsOnly(request.smartCardNumber);
    if (!isSmartCardNumber(card)) {
      throw new ApiError('Enter a valid smart card number (10 to 12 digits).', 422, 'VALIDATION_ERROR');
    }
    const plan = provider.plans.find((p) => p.id === request.planId);
    if (!plan || plan.priceKobo === undefined) throw new ApiError('Select a subscription plan.', 422, 'VALIDATION_ERROR');
    if (card.endsWith('0000')) {
      throw new ApiError('Smart card number was not found for this provider. (Test rule: numbers ending in 0000 fail.)', 422, 'CUSTOMER_NOT_FOUND');
    }
    return debitMain({
      amountKobo: plan.priceKobo,
      type: 'tv',
      title: `${provider.label} · ${plan.label}`,
      counterpartyName: TEST_CUSTOMER_NAME,
      details: [
        { label: 'Provider', value: provider.label },
        { label: 'Smart card number', value: card },
        { label: 'Plan', value: `${plan.label}${plan.hint ? ` · ${plan.hint}` : ''}` },
        { label: 'Customer', value: TEST_CUSTOMER_NAME },
      ],
      statusNote: 'Completed (test)',
    });
  },

  async validateInternetCustomer(request: ValidateInternetRequest): Promise<CustomerValidationResponse> {
    await mockDelay();
    const provider = findInternetProvider(request.providerId);
    const customerId = request.customerId.trim().toUpperCase();
    if (!isCustomerId(customerId)) {
      throw new ApiError('Enter a valid customer ID (6 to 20 letters or numbers).', 422, 'VALIDATION_ERROR');
    }
    if (customerId.endsWith('0000')) {
      throw new ApiError('Customer ID was not found for this provider. (Test rule: IDs ending in 0000 fail.)', 422, 'CUSTOMER_NOT_FOUND');
    }
    return { customerName: TEST_CUSTOMER_NAME, reference: `${provider.label} · ${customerId}` };
  },

  async payInternet(request: InternetRequest): Promise<Transaction> {
    await mockDelay(650);
    assertMockPin(request.pin);
    const provider = findInternetProvider(request.providerId);
    const customerId = request.customerId.trim().toUpperCase();
    if (!isCustomerId(customerId)) {
      throw new ApiError('Enter a valid customer ID (6 to 20 letters or numbers).', 422, 'VALIDATION_ERROR');
    }
    const plan = provider.plans.find((p) => p.id === request.planId);
    if (!plan || plan.priceKobo === undefined) throw new ApiError('Select a plan.', 422, 'VALIDATION_ERROR');
    if (customerId.endsWith('0000')) {
      throw new ApiError('Customer ID was not found for this provider. (Test rule: IDs ending in 0000 fail.)', 422, 'CUSTOMER_NOT_FOUND');
    }
    return debitMain({
      amountKobo: plan.priceKobo,
      type: 'internet',
      title: `${provider.label} · ${plan.label}`,
      counterpartyName: TEST_CUSTOMER_NAME,
      details: [
        { label: 'Provider', value: provider.label },
        { label: 'Customer ID', value: customerId },
        { label: 'Plan', value: `${plan.label}${plan.hint ? ` · ${plan.hint}` : ''}` },
        { label: 'Customer', value: TEST_CUSTOMER_NAME },
      ],
      statusNote: 'Completed (test)',
    });
  },
};
