import type { AppConfig } from '../../config/env.js';

/**
 * OTP delivery boundary.
 *
 * Development ("test" channel): no SMS is sent. The code goes back in the API response
 * (testOtp) so the mobile app can show it in the TEST MODE banner.
 *
 * Production ("sms" channel): not implemented yet. The server refuses to start until the
 * team picks an SMS provider and OTP delivery is implemented. A fixed or test OTP must
 * never work in production.
 */

export interface OtpDelivery {
  channel: 'test' | 'sms';
  testOtp?: string;
}

export interface OtpSender {
  send(phone: string, code: string): Promise<OtpDelivery>;
}

export function createOtpSender(config: AppConfig): OtpSender {
  if (config.otpChannel === 'test') {
    if (config.nodeEnv === 'production') {
      throw new Error('OTP_CHANNEL=test is not allowed in production.');
    }
    return {
      async send(_phone: string, code: string): Promise<OtpDelivery> {
        return { channel: 'test', testOtp: code };
      },
    };
  }
  throw new Error(
    'OTP_CHANNEL=sms is not implemented yet. Pick an SMS provider with the team first. See docs/architecture/backend-architecture.md.',
  );
}
