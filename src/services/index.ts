import { config } from '@/constants/config';
import { httpServices } from './http/httpServices';
import { mockServices } from './mock';
import type { Services } from './types';

/**
 * The app always talks to this one object.
 * Set EXPO_PUBLIC_USE_MOCK_API=false to switch every screen to the real REST API.
 */
export const services: Services = config.useMockApi ? mockServices : httpServices;

export * from './types';
