export type Bank = { code: string; name: string; shortName: string };

/** Nigerian banks used by the transfer form. Bank codes come from NIP. */
export const BANKS: Bank[] = [
  { code: '058', name: 'GTBank', shortName: 'GTB' },
  { code: '044', name: 'Access Bank', shortName: 'Access' },
  { code: '057', name: 'Zenith Bank', shortName: 'Zenith' },
  { code: '033', name: 'United Bank for Africa (UBA)', shortName: 'UBA' },
  { code: '011', name: 'First Bank of Nigeria', shortName: 'First' },
  { code: '50211', name: 'Kuda Microfinance Bank', shortName: 'Kuda' },
  { code: '999992', name: 'OPay', shortName: 'OPay' },
];

export function bankName(code: string): string {
  return BANKS.find((b) => b.code === code)?.name ?? 'Bank';
}

export type Beneficiary = {
  id: string;
  name: string;
  bankCode: string;
  accountNumber: string;
};

export const RECENT_BENEFICIARIES: Beneficiary[] = [
  { id: 'b1', name: 'Amina Bello', bankCode: '058', accountNumber: '0123456789' },
  { id: 'b2', name: 'Tunde Ade', bankCode: '033', accountNumber: '0011223344' },
  { id: 'b3', name: 'Ngozi Eze', bankCode: '044', accountNumber: '0099887766' },
];

/** Account lookup table for the mock backend (no real bank call). */
export const MOCK_ACCOUNT_DIRECTORY: Record<string, string> = {
  '058:0123456789': 'Amina Bello',
  '033:0011223344': 'Tunde Ade',
  '044:0099887766': 'Ngozi Eze',
};
