/** Static catalogues used by airtime, data and bill payment forms. */

export type NetworkId = 'MTN' | 'AIRTEL' | 'GLO' | '9MOBILE';

export const NETWORKS: { id: NetworkId; name: string; color: string; bg: string }[] = [
  { id: 'MTN', name: 'MTN', color: '#B45309', bg: '#FEF1D6' },
  { id: 'AIRTEL', name: 'Airtel', color: '#BA1A1A', bg: '#FFE1DC' },
  { id: 'GLO', name: 'Glo', color: '#4C1D95', bg: '#EDE9FE' },
  { id: '9MOBILE', name: '9mobile', color: '#2E1065', bg: '#EAE5F7' },
];

export type DataBundle = {
  id: string;
  network: NetworkId;
  label: string;
  size: string;
  validity: string;
  priceKobo: number;
};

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

export type Option = { id: string; label: string; hint?: string; priceKobo?: number };

export const DISCOS: Option[] = [
  { id: 'IKEDC', label: 'Ikeja Electric', hint: 'IKEDC' },
  { id: 'EKEDC', label: 'Eko Electricity', hint: 'EKEDC' },
  { id: 'AEDC', label: 'Abuja Electricity', hint: 'AEDC' },
  { id: 'PHED', label: 'Port Harcourt Electricity', hint: 'PHED' },
  { id: 'KEDCO', label: 'Kano Electricity', hint: 'KEDCO' },
  { id: 'IBEDC', label: 'Ibadan Electricity', hint: 'IBEDC' },
];

export type MeterType = 'PREPAID' | 'POSTPAID';

export const TV_PROVIDERS: { id: string; label: string; plans: Option[] }[] = [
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

export const INTERNET_PROVIDERS: { id: string; label: string; plans: Option[] }[] = [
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

/** Quick-pick amounts (in naira) used by amount inputs. */
export const AIRTIME_AMOUNTS = [100, 200, 500, 1000];
export const TRANSFER_AMOUNTS = [1000, 2500, 5000];
export const QR_AMOUNTS = [200, 450, 1000, 2000];
export const VAULT_AMOUNTS = [500, 1000, 2500, 5000];
export const ELECTRICITY_AMOUNTS = [1000, 2000, 5000];
export const MIN_AMOUNT_KOBO = 10000; // ₦100
