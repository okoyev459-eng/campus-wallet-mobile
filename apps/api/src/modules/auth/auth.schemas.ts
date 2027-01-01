import { z } from 'zod';
import { isEmail, normalizePhoneNG } from '../../utils/phone.js';

/**
 * Request validation for the auth module.
 * Messages are short and in plain English because the mobile app shows them to the student.
 */

const fullName = z
  .string({ error: 'Enter your full name.' })
  .trim()
  .min(3, 'Enter your full name.')
  .max(120, 'Name is too long.')
  .refine((value) => value.split(/\s+/).filter(Boolean).length >= 2, 'Enter your first and last name.');

const email = z
  .string({ error: 'Enter a valid email address.' })
  .trim()
  .transform((value) => value.toLowerCase())
  .refine((value) => value.length <= 254, 'Email address is too long.')
  .refine((value) => isEmail(value), 'Enter a valid email address.');

const phone = z
  .string({ error: 'Enter a valid Nigerian phone number.' })
  .trim()
  .refine((value) => normalizePhoneNG(value) !== null, 'Enter a valid Nigerian phone number.');

const registrationId = z
  .string({ error: 'This registration has expired. Create the account again.' })
  .trim()
  .min(1, 'This registration has expired. Create the account again.')
  .max(64, 'This registration has expired. Create the account again.');

export const registerSchema = z.object({
  fullName,
  email,
  phone,
  password: z
    .string({ error: 'Password must be at least 8 characters.' })
    .min(8, 'Password must be at least 8 characters.')
    .max(128, 'Password is too long.'),
  transactionPin: z
    .string({ error: 'Transaction PIN must be 4 digits.' })
    .regex(/^\d{4}$/, 'Transaction PIN must be 4 digits.'),
});

export const resendOtpSchema = z.object({
  registrationId,
});

export const verifyOtpSchema = z.object({
  registrationId,
  otp: z
    .string({ error: 'Enter the 6-digit code.' })
    .trim()
    .regex(/^\d{6}$/, 'Enter the 6-digit code.'),
});

export const loginSchema = z.object({
  identifier: z
    .string({ error: 'Enter your email or phone number.' })
    .trim()
    .min(1, 'Enter your email or phone number.')
    .max(254, 'Enter a valid email address or phone number.'),
  password: z.string({ error: 'Enter your password.' }).min(1, 'Enter your password.').max(128, 'Password is too long.'),
});

export const unlockSchema = z
  .object({
    method: z.enum(['pin', 'biometric_test'], { error: 'Choose a valid unlock method.' }),
    pin: z.string({ error: 'Enter your 4-digit PIN.' }).optional(),
  })
  .superRefine((value, ctx) => {
    if (value.method === 'pin' && !/^\d{4}$/.test(value.pin ?? '')) {
      ctx.addIssue({ code: 'custom', path: ['pin'], message: 'Enter your 4-digit PIN.' });
    }
  });
