/**
 * Runtime configuration.
 *
 * EXPO_PUBLIC_* variables are read at build time by Expo.
 * Copy `.env.example` to `.env` and adjust the values.
 */
const useMockApi = process.env.EXPO_PUBLIC_USE_MOCK_API !== 'false';
const apiBaseUrl = process.env.EXPO_PUBLIC_API_BASE_URL ?? 'http://localhost:4000/api/v1';

export const config = {
  apiBaseUrl,
  /** When true the app talks to the isolated in-memory mock backend. */
  useMockApi,
  /** Test mode adds visible labels so nothing looks like a real payment. */
  testMode: useMockApi,
  requestTimeoutMs: 15000,
  mockLatencyMs: 450,
} as const;

/** Test accounts and codes for the mock backend. Shown in the UI only in test mode. */
export const testCredentials = {
  email: 'chinedu.okafor@unilag.edu.ng',
  phone: '08034518920',
  password: 'Test1234!',
  otp: '123456',
  pin: '1234',
  incomingQr: 'QR-7K3P-8492',
} as const;
