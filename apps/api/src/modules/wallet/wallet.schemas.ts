import { z } from 'zod';
import { isPhoneNG, normalizePhoneNG } from '../../utils/phone.js';

export const bankCodeSchema = z
  .string({ error: 'Select the recipient bank.' })
  .trim()
  .min(1, 'Select the recipient bank.')
  .max(16, 'Select the recipient bank.');

export const accountNumberSchema = z
  .string({ error: 'Account number must be 10 digits.' })
  .trim()
  .regex(/^\d{10}$/, 'Account number must be 10 digits.');

export const pinSchema = z
  .string({ error: 'Enter your 4-digit PIN.' })
  .regex(/^\d{4}$/, 'Enter your 4-digit PIN.');

export const positiveAmountSchema = z
  .number({ error: 'Enter a valid amount.' })
  .int('Enter a valid amount.')
  .positive('Enter a valid amount.');

export const resolveAccountSchema = z.object({
  bankCode: bankCodeSchema,
  accountNumber: accountNumberSchema,
});

export const transferSchema = z.object({
  bankCode: bankCodeSchema,
  accountNumber: accountNumberSchema,
  accountName: z.string().trim().max(120).optional(),
  amountKobo: positiveAmountSchema,
  remark: z.string().trim().max(140, 'Remark is too long.').optional(),
  pin: z.string().optional(),
  authMethod: z.enum(['pin', 'biometric_test'], { error: 'Choose a valid confirmation method.' }).default('pin'),
  idempotencyKey: z
    .string({ error: 'Missing request key.' })
    .trim()
    .min(8, 'Missing request key.')
    .max(80, 'The request key is too long.'),
});

export const vaultMoveSchema = z.object({
  amountKobo: positiveAmountSchema,
  pin: pinSchema,
});

export const fundWalletSchema = z.object({
  amountKobo: positiveAmountSchema,
});

export const airtimeSchema = z.object({
  network: z.enum(['MTN', 'AIRTEL', 'GLO', '9MOBILE'], { error: 'Select a network.' }),
  phone: z
    .string({ error: 'Enter a valid Nigerian phone number.' })
    .trim()
    .refine((value) => isPhoneNG(value), 'Enter a valid Nigerian phone number.'),
  amountKobo: positiveAmountSchema,
  pin: pinSchema,
});

export const dataSchema = z.object({
  network: z.enum(['MTN', 'AIRTEL', 'GLO', '9MOBILE'], { error: 'Select a network.' }),
  phone: z
    .string({ error: 'Enter a valid Nigerian phone number.' })
    .trim()
    .refine((value) => isPhoneNG(value), 'Enter a valid Nigerian phone number.'),
  bundleId: z.string({ error: 'Select a data bundle for this network.' }).trim().min(1, 'Select a data bundle for this network.'),
  pin: pinSchema,
});

export const validateMeterSchema = z.object({
  discoId: z.string({ error: 'Select your electricity provider.' }).trim().min(1, 'Select your electricity provider.'),
  meterNumber: z.string({ error: 'Enter a valid meter number (10 to 13 digits).' }).trim().min(1, 'Enter a valid meter number (10 to 13 digits).'),
  meterType: z.enum(['PREPAID', 'POSTPAID'], { error: 'Select the meter type.' }),
});

export const electricitySchema = validateMeterSchema.extend({
  amountKobo: positiveAmountSchema,
  phone: z.string().trim().optional(),
  pin: pinSchema,
  customerName: z.string().trim().max(120).optional(),
});

export const validateTvSchema = z.object({
  providerId: z.string({ error: 'Select your TV provider.' }).trim().min(1, 'Select your TV provider.'),
  smartCardNumber: z
    .string({ error: 'Enter a valid smart card number (10 to 12 digits).' })
    .trim()
    .min(1, 'Enter a valid smart card number (10 to 12 digits).'),
});

export const tvSchema = validateTvSchema.extend({
  planId: z.string({ error: 'Select a subscription plan.' }).trim().min(1, 'Select a subscription plan.'),
  pin: pinSchema,
  customerName: z.string().trim().max(120).optional(),
});

export const validateInternetSchema = z.object({
  providerId: z.string({ error: 'Select your internet provider.' }).trim().min(1, 'Select your internet provider.'),
  customerId: z
    .string({ error: 'Enter a valid customer ID (6 to 20 letters or numbers).' })
    .trim()
    .min(1, 'Enter a valid customer ID (6 to 20 letters or numbers).'),
});

export const internetSchema = validateInternetSchema.extend({
  planId: z.string({ error: 'Select a plan.' }).trim().min(1, 'Select a plan.'),
  pin: pinSchema,
  customerName: z.string().trim().max(120).optional(),
});

export const createQrSchema = z.object({
  amountKobo: positiveAmountSchema,
  note: z.string().trim().max(120, 'Note is too long.').optional(),
  pin: pinSchema,
});

export const resolveQrSchema = z.object({
  code: z
    .string({ error: 'Enter a QR code.' })
    .trim()
    .min(1, 'Enter a QR code.')
    .max(64, 'This QR code is not valid. Ask the other person to show it again.'),
});

export const receiveQrSchema = resolveQrSchema;

export const collectionPaySchema = z.object({
  pin: pinSchema,
});

export const kycSchema = z.object({
  nin: z
    .string({ error: 'Enter your 11-digit NIN.' })
    .trim()
    .regex(/^\d{11}$/, 'Enter your 11-digit NIN.'),
  livenessCheck: z.boolean({ error: 'Complete the liveness check first.' }),
});

export const settingsPatchSchema = z
  .object({
    biometricLogin: z.boolean().optional(),
    biometricTransfers: z.boolean().optional(),
    notifyTransactions: z.boolean().optional(),
    notifyDues: z.boolean().optional(),
    notifyReminders: z.boolean().optional(),
  })
  .strict();

export const changePinSchema = z.object({
  currentPin: z.string({ error: 'Enter your current PIN.' }).regex(/^\d{4}$/, 'Enter your current PIN.'),
  newPin: z.string({ error: 'New PIN must be 4 digits.' }).regex(/^\d{4}$/, 'New PIN must be 4 digits.'),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string({ error: 'Enter your current password.' }).min(1, 'Enter your current password.'),
  newPassword: z
    .string({ error: 'New password must be at least 8 characters.' })
    .min(8, 'New password must be at least 8 characters.')
    .max(128, 'New password is too long.'),
});

/** Normalises a Nigerian phone number for payment requests. */
export function normalisePhone(phone: string): string {
  return normalizePhoneNG(phone) ?? phone.trim();
}
