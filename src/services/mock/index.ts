import type { Services } from '../types';
import { mockAuthService } from './mockAuthService';
import { mockWalletService } from './mockWalletService';
import { mockQrService } from './mockQrService';
import { mockPaymentService } from './mockPaymentService';
import { mockCollectionsService } from './mockCollectionsService';
import { mockProfileService } from './mockProfileService';

/** Isolated, in-memory backend for development and tests. No real money moves. */
export const mockServices: Services = {
  auth: mockAuthService,
  wallet: mockWalletService,
  qr: mockQrService,
  payments: mockPaymentService,
  collections: mockCollectionsService,
  profile: mockProfileService,
};
