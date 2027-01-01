import { ApiError } from '@/api/client';
import { testCredentials } from '@/constants/config';
import type {
  AuthSession,
  KycRequest,
  KycResult,
  LoginRequest,
  RegisterRequest,
  RegisterResponse,
  ResendOtpResponse,
  UnlockRequest,
  UnlockResponse,
  User,
  VerifyOtpRequest,
} from '@/types/api';
import { isEmail, isPhoneNG, isPin } from '@/utils/validation';
import { identifierMatchesPhone, mockDb, mockDelay, newId, nowIso, resetMockDb } from './mockDb';
import type { AuthService } from '../types';

function createSession(): AuthSession {
  return {
    accessToken: 'mock-access-token',
    expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
    user: { ...mockDb.user },
  };
}

export const mockAuthService: AuthService = {
  async register(request: RegisterRequest): Promise<RegisterResponse> {
    await mockDelay();
    const errors: string[] = [];
    if (request.fullName.trim().split(/\s+/).length < 2) errors.push('Enter your first and last name.');
    if (!isEmail(request.email)) errors.push('Enter a valid email address.');
    if (!isPhoneNG(request.phone)) errors.push('Enter a valid Nigerian phone number.');
    if (request.password.length < 8) errors.push('Password must be at least 8 characters.');
    if (!isPin(request.transactionPin)) errors.push('Transaction PIN must be 4 digits.');
    if (errors.length) throw new ApiError(errors[0], 422, 'VALIDATION_ERROR', { errors });

    const registrationId = newId('reg');
    mockDb.pendingRegistration = {
      registrationId,
      fullName: request.fullName.trim(),
      email: request.email.trim().toLowerCase(),
      phone: request.phone.trim(),
      password: request.password,
      transactionPin: request.transactionPin,
      testOtp: testCredentials.otp,
    };
    return {
      registrationId,
      phone: request.phone.trim(),
      channel: 'test',
      testOtp: testCredentials.otp,
    };
  },

  async resendOtp(registrationId: string): Promise<ResendOtpResponse> {
    await mockDelay();
    const pending = mockDb.pendingRegistration;
    if (!pending || pending.registrationId !== registrationId) {
      throw new ApiError('This registration has expired. Create the account again.', 404, 'REGISTRATION_NOT_FOUND');
    }
    return { sent: true, channel: 'test', testOtp: pending.testOtp };
  },

  async verifyOtp(request: VerifyOtpRequest): Promise<AuthSession> {
    await mockDelay();
    const pending = mockDb.pendingRegistration;
    if (!pending || pending.registrationId !== request.registrationId) {
      throw new ApiError('This registration has expired. Create the account again.', 404, 'REGISTRATION_NOT_FOUND');
    }
    if (request.otp !== pending.testOtp) {
      throw new ApiError('The code is not correct. Check the code and try again.', 422, 'INVALID_OTP');
    }
    mockDb.user = {
      ...mockDb.user,
      fullName: pending.fullName,
      email: pending.email,
      phone: pending.phone,
      kycStatus: 'pending',
      kycTier: 0,
    };
    mockDb.wallet = { ...mockDb.wallet, accountName: pending.fullName };
    mockDb.password = pending.password;
    mockDb.pin = pending.transactionPin;
    mockDb.pendingRegistration = null;
    return createSession();
  },

  async login(request: LoginRequest): Promise<AuthSession> {
    await mockDelay();
    const identifier = request.identifier.trim().toLowerCase();

    const demoLogin =
      (identifier === testCredentials.email || identifierMatchesPhone(identifier, testCredentials.phone)) &&
      request.password === testCredentials.password;
    if (demoLogin) return createSession();

    const matchesRegistered =
      identifier === mockDb.user.email.toLowerCase() || identifierMatchesPhone(identifier, mockDb.user.phone);
    if (matchesRegistered && request.password === mockDb.password) return createSession();

    throw new ApiError('Email or password is not correct.', 401, 'INVALID_CREDENTIALS');
  },

  async unlock(request: UnlockRequest): Promise<UnlockResponse> {
    await mockDelay(250);
    if (request.method === 'biometric_test') {
      if (!mockDb.settings.biometricLogin) {
        throw new ApiError('Biometric login is turned off. Use your PIN.', 403, 'BIOMETRIC_DISABLED');
      }
      return { unlocked: true };
    }
    if (request.pin !== mockDb.pin) {
      throw new ApiError('Incorrect PIN. Try again.', 401, 'INVALID_PIN');
    }
    return { unlocked: true };
  },

  async submitKyc(request: KycRequest): Promise<KycResult> {
    await mockDelay(600);
    if (!/^\d{11}$/.test(request.nin)) {
      throw new ApiError('Enter your 11-digit NIN.', 422, 'VALIDATION_ERROR');
    }
    if (!request.livenessCheck) {
      throw new ApiError('Complete the liveness check first.', 422, 'LIVENESS_REQUIRED');
    }

    // Test rules so QA can preview all three result screens.
    let status: KycResult['status'] = 'success';
    let message = 'Your identity is verified. Tier 2 limits are now active (test).';
    let kycStatus: User['kycStatus'] = 'verified';
    let tier: User['kycTier'] = 2;
    if (request.nin.startsWith('0000')) {
      status = 'failed';
      message = 'We could not match your NIN. Check the number and try again. (Test rule: NIN starts with 0000.)';
      kycStatus = 'failed';
      tier = 0;
    } else if (request.nin.endsWith('00')) {
      status = 'pending';
      message = 'Your NIN matched. The liveness check is waiting for review. (Test rule: NIN ends with 00.)';
      kycStatus = 'pending';
      tier = 1;
    }

    mockDb.user = { ...mockDb.user, kycStatus, kycTier: tier };
    mockDb.kycResult = { status, message };
    return { status, message, user: { ...mockDb.user } };
  },

  async logout(): Promise<void> {
    await mockDelay(150);
  },

  async me(): Promise<User> {
    await mockDelay(150);
    return { ...mockDb.user };
  },
};

/** Test helper: put the mock backend back to its seeded state. */
export const resetMockBackend = resetMockDb;
export const mockNow = nowIso;
