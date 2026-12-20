import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { AmountField } from '@/components/ui/AmountField';
import { AppButton } from '@/components/ui/AppButton';
import { Card } from '@/components/ui/Card';
import { KeyValueRow } from '@/components/ui/Basics';
import { Icon } from '@/components/ui/Icon';
import { Screen } from '@/components/ui/Screen';
import { SelectField } from '@/components/ui/SelectField';
import { TestModeBanner } from '@/components/ui/TestModeBanner';
import { TextField } from '@/components/ui/TextField';
import { BANKS, RECENT_BENEFICIARIES, bankName } from '@/constants/banks';
import { TRANSFER_AMOUNTS } from '@/constants/services';
import { colors, fonts, radius, spacing, typography } from '@/constants/theme';
import { useWallet } from '@/features/wallet/WalletProvider';
import { services } from '@/services';
import { getErrorMessage } from '@/utils/errors';
import { digitsOnly, formatAccountNumber, formatKobo, initials, parseNairaToKobo } from '@/utils/format';
import { validateTransfer } from '@/utils/validation';

const BANK_OPTIONS = BANKS.map((bank) => ({ label: bank.name, value: bank.code }));

type LookupState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'done'; name: string }
  | { status: 'error'; message: string };

const PREFILLED_BANK = '058';
const PREFILLED_ACCOUNT = '0123456789';

export default function SendScreen() {
  const router = useRouter();
  const { wallet } = useWallet();

  // The send form starts with Amina Bello prefilled, like the mockup.
  const [bankCode, setBankCode] = useState(PREFILLED_BANK);
  const [accountNumber, setAccountNumber] = useState(PREFILLED_ACCOUNT);
  const [lookup, setLookup] = useState<LookupState>({ status: 'loading' });
  const [amount, setAmount] = useState('2500');
  const [remark, setRemark] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  const accountReady = digitsOnly(accountNumber).length === 10;

  // Runs when the bank or the 10-digit account number changes. The loading
  // state is set in the change handlers, so the effect only stores the result.
  useEffect(() => {
    if (!accountReady || !bankCode) return;
    let cancelled = false;
    services.wallet
      .resolveAccount({ bankCode, accountNumber: digitsOnly(accountNumber) })
      .then((result) => {
        if (!cancelled) setLookup({ status: 'done', name: result.accountName });
      })
      .catch((error) => {
        if (!cancelled) {
          setLookup({ status: 'error', message: getErrorMessage(error, 'Could not check this account.') });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [bankCode, accountNumber, accountReady]);

  const accountError = errors.accountNumber || (lookup.status === 'error' ? lookup.message : undefined);

  const clearError = (key: string) => {
    if (errors[key]) setErrors((prev) => ({ ...prev, [key]: '' }));
  };

  const selectBeneficiary = (beneficiary: (typeof RECENT_BENEFICIARIES)[number]) => {
    setBankCode(beneficiary.bankCode);
    setAccountNumber(beneficiary.accountNumber);
    setLookup({ status: 'loading' });
    setErrors((prev) => ({ ...prev, accountNumber: '', bankCode: '' }));
  };

  const handleContinue = () => {
    const accountName = lookup.status === 'done' ? lookup.name : undefined;
    const nextErrors = validateTransfer({
      bankCode,
      accountNumber: digitsOnly(accountNumber),
      accountName,
      amount,
      balanceKobo: wallet?.mainKobo,
    });
    if (lookup.status === 'loading') nextErrors.accountNumber = 'Wait for the account name check.';
    if (lookup.status === 'error') nextErrors.accountNumber = lookup.message;
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;
    const amountKobo = parseNairaToKobo(amount);
    if (amountKobo === null || !accountName) return;
    router.push({
      pathname: '/transfer/confirm',
      params: {
        bankCode,
        accountNumber: digitsOnly(accountNumber),
        accountName,
        amountKobo: String(amountKobo),
        remark: remark.trim(),
      },
    });
  };

  const amountKobo = parseNairaToKobo(amount) ?? 0;

  return (
    <Screen contentStyle={styles.content}>
      <TestModeBanner compact />

      <View style={styles.header}>
        <View>
          <Text style={styles.title} accessibilityRole="header">
            Send money
          </Text>
          <Text style={styles.subtitle}>Online bank transfer</Text>
        </View>
        <View style={styles.lockCircle}>
          <Icon name="lock-outline" size={20} color={colors.primary} />
        </View>
      </View>

      {/* From account */}
      <View style={styles.fromCard}>
        <View style={styles.fromLeft}>
          <View style={styles.fromIcon}>
            <Icon name="wallet-outline" size={20} color={colors.white} />
          </View>
          <View>
            <Text style={styles.fromLabel}>From · Main Wallet</Text>
            <Text style={styles.fromAccount}>
              {formatAccountNumber(wallet?.accountNumber ?? '0123456789')}
            </Text>
          </View>
        </View>
        <View style={styles.fromRight}>
          <Text style={styles.fromLabel}>Balance</Text>
          <Text style={styles.fromBalance}>{wallet ? formatKobo(wallet.mainKobo) : '—'}</Text>
        </View>
      </View>

      {/* Online notice */}
      <Card variant="tinted">
        <View style={styles.noticeRow}>
          <Icon name="wifi" size={17} color={colors.info} />
          <Text style={styles.noticeTitle}>You are online · normal bank transfer</Text>
        </View>
        <Pressable
          onPress={() => router.push('/offline')}
          accessibilityRole="button"
          accessibilityLabel="No network? Send with a QR code from Offline Vault"
          style={styles.noticeLinkRow}
        >
          <Icon name="qrcode" size={15} color={colors.primary} />
          <Text style={styles.noticeLink}>No network? Send with a QR code from Offline Vault</Text>
        </Pressable>
      </Card>

      {/* Recent beneficiaries */}
      <View>
        <Text style={styles.sectionLabel}>Recent</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.beneficiaries}>
          {RECENT_BENEFICIARIES.map((beneficiary, index) => {
            const active = accountNumber === beneficiary.accountNumber && bankCode === beneficiary.bankCode;
            return (
              <Pressable
                key={beneficiary.id}
                onPress={() => selectBeneficiary(beneficiary)}
                accessibilityRole="button"
                accessibilityLabel={`Send to ${beneficiary.name}`}
                style={styles.beneficiary}
              >
                <View style={[styles.beneficiaryAvatar, active && styles.beneficiaryAvatarActive]}>
                  <Text style={styles.beneficiaryInitials}>{initials(beneficiary.name)}</Text>
                </View>
                <Text style={styles.beneficiaryName} numberOfLines={1}>
                  {beneficiary.name.split(' ')[0]}
                </Text>
              </Pressable>
            );
          })}
          <Pressable
            onPress={() => {
              setAccountNumber('');
              setLookup({ status: 'idle' });
              setErrors({});
            }}
            accessibilityRole="button"
            accessibilityLabel="New recipient"
            style={styles.beneficiary}
          >
            <View style={[styles.beneficiaryAvatar, styles.beneficiaryNew]}>
              <Icon name="plus" size={20} color={colors.primary} />
            </View>
            <Text style={styles.beneficiaryName}>New</Text>
          </Pressable>
        </ScrollView>
      </View>

      {/* Form */}
      <View style={styles.form}>
        <SelectField
          label="Recipient bank"
          value={bankCode}
          options={BANK_OPTIONS}
          onChange={(value) => {
            setBankCode(value);
            if (accountReady) setLookup({ status: 'loading' });
            clearError('bankCode');
          }}
          error={errors.bankCode || undefined}
          sheetTitle="Select recipient bank"
        />

        <TextField
          label="Account number"
          placeholder="10-digit account number"
          value={accountNumber}
          onChangeText={(value) => {
            const digits = digitsOnly(value).slice(0, 10);
            setAccountNumber(digits);
            setLookup(digits.length === 10 ? { status: 'loading' } : { status: 'idle' });
            clearError('accountNumber');
          }}
          error={accountError || undefined}
          icon="account-outline"
          keyboardType="number-pad"
          maxLength={10}
          autoComplete="off"
          style={{ fontFamily: fonts.mono }}
          right={
            lookup.status === 'loading' ? (
              <ActivityIndicator size="small" color={colors.primary} />
            ) : lookup.status === 'done' ? (
              <View style={styles.resolvedChip}>
                <Icon name="check-circle" size={14} color={colors.onSuccessContainer} />
                <Text style={styles.resolvedName} numberOfLines={1}>
                  {lookup.name}
                </Text>
              </View>
            ) : null
          }
        />

        <AmountField
          label="Amount"
          value={amount}
          onChangeText={(value) => {
            setAmount(value);
            clearError('amount');
          }}
          error={errors.amount || undefined}
          quickAmounts={TRANSFER_AMOUNTS}
        />

        <TextField
          label="Remark (optional)"
          placeholder="What is this for?"
          value={remark}
          onChangeText={setRemark}
          maxLength={60}
        />

        <Card>
          <KeyValueRow label="Amount" value={formatKobo(amountKobo)} />
          <KeyValueRow label="Transfer fee" value="₦0.00" tint={colors.onSuccessContainer} />
          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>Total debit</Text>
            <Text style={styles.totalValue}>{formatKobo(amountKobo)}</Text>
          </View>
        </Card>

        {lookup.status === 'done' ? (
          <Text style={styles.lookupNote}>
            {bankName(bankCode)} account checked. Recipient: {lookup.name}.
          </Text>
        ) : null}

        <AppButton title="Continue" onPress={handleContinue} icon="arrow-right" />
        <Text style={styles.secureNote}>You will confirm with your transaction PIN or Face ID</Text>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingBottom: 108, gap: spacing.lg },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { ...typography.h1, fontSize: 26 },
  subtitle: { ...typography.small, marginTop: 2 },
  lockCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.outline,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fromCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.navy,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  fromLeft: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, flex: 1 },
  fromIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  fromLabel: { fontFamily: fonts.body, fontSize: 11.5, color: '#DDD6FE' },
  fromAccount: { fontFamily: fonts.mono, fontSize: 12.5, color: colors.white, marginTop: 2 },
  fromRight: { alignItems: 'flex-end' },
  fromBalance: { fontFamily: fonts.displayBold, fontSize: 14.5, color: colors.white, marginTop: 2 },
  noticeRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  noticeTitle: { fontFamily: fonts.bodySemiBold, fontSize: 12.5, color: colors.text },
  noticeLinkRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: spacing.sm },
  noticeLink: { flex: 1, fontFamily: fonts.bodySemiBold, fontSize: 11.5, lineHeight: 16, color: colors.primary },
  sectionLabel: { fontFamily: fonts.bodySemiBold, fontSize: 12, color: colors.textMuted, marginBottom: spacing.sm },
  beneficiaries: { gap: spacing.lg, paddingRight: spacing.md },
  beneficiary: { alignItems: 'center', gap: 5, width: 56 },
  beneficiaryAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.secondaryContainer,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  beneficiaryAvatarActive: { borderColor: colors.primary },
  beneficiaryInitials: { fontFamily: fonts.displayBold, fontSize: 15, color: colors.primary },
  beneficiaryNew: { borderWidth: 1, borderStyle: 'dashed', borderColor: colors.outlineStrong, backgroundColor: colors.surface },
  beneficiaryName: { fontFamily: fonts.bodySemiBold, fontSize: 11.5, color: colors.text },
  form: { gap: spacing.md },
  resolvedChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: radius.full,
    backgroundColor: colors.successContainer,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    maxWidth: 130,
  },
  resolvedName: { fontFamily: fonts.bodySemiBold, fontSize: 10.5, color: colors.onSuccessContainer, flexShrink: 1 },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: spacing.sm,
  },
  totalLabel: { fontFamily: fonts.bodyBold, fontSize: 14, color: colors.text },
  totalValue: { fontFamily: fonts.displayBold, fontSize: 19, color: colors.primary },
  lookupNote: { fontFamily: fonts.body, fontSize: 11.5, color: colors.textMuted, lineHeight: 16 },
  secureNote: { textAlign: 'center', fontFamily: fonts.body, fontSize: 11.5, color: colors.textMuted, marginTop: -4 },
});
