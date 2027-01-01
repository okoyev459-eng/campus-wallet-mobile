import type { MeterType, NetworkId } from '@campus-wallet/contracts';

/**
 * Static biller and data catalogues for the mock payment provider.
 * Values match the sample catalogues in the mobile app. A catalogue API (GET /billers)
 * exposes them so prices can move to the database later.
 */

export const NETWORKS: { id: NetworkId; name: string }[] = [
  { id: 'MTN', name: 'MTN' },
  { id: 'AIRTEL', name: 'Airtel' },
  { id: 'GLO', name: 'Glo' },
  { id: '9MOBILE', name: '9mobile' },
];

export interface DataBundle {
  id: string;
  network: NetworkId;
  label: string;
  size: string;
  validity: string;
  priceKobo: number;
}

export const DATA_BUNDLES: DataBundle[] = [
  { id: 'mtn-500mb-1d', network: 'MTN', label: '500MB', size: '500MB', validity: '1 day', priceKobo: 15000 },
  { id: 'mtn-1gb-7d', network: 'MTN', label: '1GB', size: '1GB', validity: '7 days', priceKobo: 50000 },
  { id: 'mtn-2gb-30d', network: 'MTN', label: '2GB', size: '2GB', validity: '30 days', priceKobo: 90000 },
  { id: 'mtn-10gb-30d', network: 'MTN', label: '10GB', size: '10GB', validity: '30 days', priceKobo: 250000 },
  { id: 'airtel-500mb-1d', network: 'AIRTEL', label: '500MB', size: '500MB', validity: '1 day', priceKobo: 14000 },
  { id: 'airtel-1gb-7d', network: 'AIRTEL', label: '1GB', size: '1GB', validity: '7 days', priceKobo: 48000 },
  { id: 'airtel-2gb-30d', network: 'AIRTEL', label: '2GB', size: '2GB', validity: '30 days', priceKobo: 85000 },
  { id: 'airtel-10gb-30d', network: 'AIRTEL', label: '10GB', size: '10GB', validity: '30 days', priceKobo: 240000 },
  { id: 'glo-500mb-1d', network: 'GLO', label: '500MB', size: '500MB', validity: '1 day', priceKobo: 12000 },
  { id: 'glo-1gb-7d', network: 'GLO', label: '1GB', size: '1GB', validity: '7 days', priceKobo: 40000 },
  { id: 'glo-2gb-30d', network: 'GLO', label: '2GB', size: '2GB', validity: '30 days', priceKobo: 75000 },
  { id: 'glo-10gb-30d', network: 'GLO', label: '10GB', size: '10GB', validity: '30 days', priceKobo: 220000 },
  { id: '9mobile-500mb-1d', network: '9MOBILE', label: '500MB', size: '500MB', validity: '1 day', priceKobo: 13000 },
  { id: '9mobile-1gb-7d', network: '9MOBILE', label: '1GB', size: '1GB', validity: '7 days', priceKobo: 45000 },
  { id: '9mobile-2gb-30d', network: '9MOBILE', label: '2GB', size: '2GB', validity: '30 days', priceKobo: 80000 },
  { id: '9mobile-10gb-30d', network: '9MOBILE', label: '10GB', size: '10GB', validity: '30 days', priceKobo: 230000 },
];

export const DISCOS: { id: string; label: string }[] = [
  { id: 'IKEDC', label: 'Ikeja Electric' },
  { id: 'EKEDC', label: 'Eko Electricity' },
  { id: 'AEDC', label: 'Abuja Electricity' },
  { id: 'PHED', label: 'Port Harcourt Electricity' },
  { id: 'KEDCO', label: 'Kano Electricity' },
  { id: 'IBEDC', label: 'Ibadan Electricity' },
];

export interface PlanOption {
  id: string;
  label: string;
  hint?: string;
  priceKobo: number;
}

export interface ProviderCatalogue {
  id: string;
  label: string;
  plans: PlanOption[];
}

export const TV_PROVIDERS: ProviderCatalogue[] = [
  {
    id: 'DSTV',
    label: 'DStv',
    plans: [
      { id: 'dstv-padi', label: 'DStv Padi', hint: '1 month', priceKobo: 440000 },
      { id: 'dstv-yanga', label: 'DStv Yanga', hint: '1 month', priceKobo: 600000 },
      { id: 'dstv-confam', label: 'DStv Confam', hint: '1 month', priceKobo: 1100000 },
      { id: 'dstv-compact', label: 'DStv Compact', hint: '1 month', priceKobo: 1900000 },
    ],
  },
  {
    id: 'GOTV',
    label: 'GOtv',
    plans: [
      { id: 'gotv-smallie', label: 'GOtv Smallie', hint: '1 month', priceKobo: 190000 },
      { id: 'gotv-jinja', label: 'GOtv Jinja', hint: '1 month', priceKobo: 390000 },
      { id: 'gotv-jolli', label: 'GOtv Jolli', hint: '1 month', priceKobo: 580000 },
      { id: 'gotv-max', label: 'GOtv Max', hint: '1 month', priceKobo: 850000 },
    ],
  },
  {
    id: 'STARTIMES',
    label: 'StarTimes',
    plans: [
      { id: 'st-nova', label: 'Nova', hint: '1 month', priceKobo: 190000 },
      { id: 'st-basic', label: 'Basic', hint: '1 month', priceKobo: 370000 },
      { id: 'st-smart', label: 'Smart', hint: '1 month', priceKobo: 550000 },
    ],
  },
];

export const INTERNET_PROVIDERS: ProviderCatalogue[] = [
  {
    id: 'SPECTRANET',
    label: 'Spectranet',
    plans: [
      { id: 'sp-15gb', label: '15GB', hint: '30 days', priceKobo: 650000 },
      { id: 'sp-30gb', label: '30GB', hint: '30 days', priceKobo: 1100000 },
      { id: 'sp-60gb', label: '60GB', hint: '30 days', priceKobo: 1800000 },
    ],
  },
  {
    id: 'SMILE',
    label: 'Smile',
    plans: [
      { id: 'sm-10gb', label: '10GB', hint: '30 days', priceKobo: 500000 },
      { id: 'sm-25gb', label: '25GB', hint: '30 days', priceKobo: 1000000 },
      { id: 'sm-50gb', label: '50GB', hint: '30 days', priceKobo: 1700000 },
    ],
  },
  {
    id: 'SWIFT',
    label: 'Swift Networks',
    plans: [
      { id: 'sw-20gb', label: '20GB', hint: '30 days', priceKobo: 800000 },
      { id: 'sw-40gb', label: '40GB', hint: '30 days', priceKobo: 1400000 },
    ],
  },
];

export const METER_TYPES: Record<MeterType, string> = {
  PREPAID: 'Prepaid',
  POSTPAID: 'Postpaid',
};
