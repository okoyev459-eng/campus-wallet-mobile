import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { AmountField } from '@/components/ui/AmountField';
import { AppButton } from '@/components/ui/AppButton';
import { AppHeader } from '@/components/ui/AppHeader';
import { Card } from '@/components/ui/Card';
import { Icon } from '@/components/ui/Icon';
import { PaymentConfirmSheet } from '@/components/ui/PaymentConfirmSheet';
import { Screen } from '@/components/ui/Screen';
import { SelectField } from '@/components/ui/SelectField';
import { TestModeBanner } from '@/components/ui/TestModeBanner';
import { TextField } from '@/components/ui/TextField';
import { DISCOS, ELECTRICITY_AMOUNTS, type MeterType } from '@/constants/services';
import { colors, fonts, radius, spacing, typography } from '@/constants/theme';
import { useConfirmPayment } from '@/hooks/useConfirmPayment';
import { services } from '@/services';
import { getErrorMessage } from '@/utils/errors';
import { digitsOnly, formatKobo, parseNairaToKobo } from '@/utils/format';
import { amountError, isMeterNumber } from '@/utils/validation';

const DISCO_OPTIONS = DISCOS.map((disco) => ({ label: disco.label, value: disco.id, hint: disco.hint }));

export default function ElectricityScreen() {
  const router = useRouter();
  const sheet = useConfirmPayment();
  const [discoId, setDiscoId] = useState<string | null>(null);
  const [meterNumber, setMeterNumber] = useState('');
  const [meterType, setMeterType] = useState<MeterType>('PREPAID');
  const [amount, setAmount] = useState('');
  const [phone, setPhone] = useState('');
  const [customerName, setCustomerName] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [verifying, setVerifying] = useState(false);

  const amountKobo = parseNairaToKobo(amount) ?? 0;
  const disco = DISCOS.find((d) => d.id === discoId);
  const meterDigits = digitsOnly(meterNumber);

  const clear = (key: string) => {
    if (errors[key] || customerName) {
      setErrors((prev) => ({ ...prev, [key]: '' }));
      if (key === 'meterNumber' || key === 'discoId') setCustomerName(null);
    }
  };

  const handleContinue = async () => {
    const next: Record<string, string> = {};
    if (!discoId) next.discoId = 'Select your electricity provider.';
    if (!isMeterNumber(meterDigits)) next.meterNumber = 'Enter a valid meter number (10 to 13 digits).';
    const amountErr = amountError(amount, { minKobo: 10000, label: 'Amount' });
    if (amountErr) next.amount = amountErr;
    if (phone && !/^\d{10,14}$/.test(digitsOnly(phone))) next.phone = 'Enter a valid phone number or leave it empty.';
    setErrors(next);
    if (Object.keys(next).length > 0 || !discoId) return;

    setVerifying(true);
    try {
      const result = await services.payments.validateMeter({
        discoId,
        meterNumber: meterDigits,
        meterType,
      });
      setCustomerName(result.customerName);
      sheet.open();
    } catch (e) {
      setErrors((prev) => ({ ...prev, meterNumber: getErrorMessage(e, 'Could not verify this meter number.') }));
    } finally {
      setVerifying(false);
    }
  };

  return (
    <Screen
      footer={
        <View style={styles.footer}>
          <AppButton title="Continue" onPress={handleContinue} loading={verifying} icon="arrow-right" />
          <Text style={styles.secureNote}>We check the meter first, then you confirm with your PIN.</Text>
        </View>
      }
    >
      <AppHeader
        back
        title="Electricity"
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/payments/bills'))}
      />

      <TestModeBanner compact text="TEST MODE · Meter check is simulated. Numbers ending in 0000 fail the check." />

      <View style={styles.form}>
        <SelectField
          label="Electricity provider"
          value={discoId}
          options={DISCO_OPTIONS}
          onChange={(value) => {
            setDiscoId(value);
            clear('discoId');
          }}
          placeholder="Select your provider"
          error={errors.discoId || undefined}
          sheetTitle="Select electricity provider"
        />

        <View>
          <Text style={styles.label}>Meter type</Text>
          <View style={styles.segment}>
            {(['PREPAID', 'POSTPAID'] as MeterType[]).map((type) => {
              const active = meterType === type;
              return (
                <Pressable
                  key={type}
                  onPress={() => setMeterType(type)}
                  accessibilityRole="button"
                  accessibilityLabel={type === 'PREPAID' ? 'Prepaid meter' : 'Postpaid meter'}
                  accessibilityState={{ selected: active }}
                  style={[styles.segmentItem, active && styles.segmentItemActive]}
                >
                  <Text style={[styles.segmentText, active && styles.segmentTextActive]}>
                    {type === 'PREPAID' ? 'Prepaid' : 'Postpaid'}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <TextField
          label="Meter number"
          placeholder="10 to 13 digits"
          value={meterNumber}
          onChangeText={(value) => {
            setMeterNumber(digitsOnly(value).slice(0, 13));
            clear('meterNumber');
          }}
          error={errors.meterNumber || undefined}
          icon="flash-outline"
          keyboardType="number-pad"
          maxLength={13}
          style={{ fontFamily: fonts.mono }}
        />

        {customerName ? (
          <Card variant="tinted" style={styles.verified}>
            <Icon name="check-circle" size={18} color={colors.info} />
            <View style={{ flex: 1 }}>
              <Text style={styles.verifiedTitle}>Meter verified</Text>
              <Text style={styles.verifiedName}>{customerName}</Text>
            </View>
          </Card>
        ) : null}

        <Card>
          <AmountField
            label="Amount"
            value={amount}
            onChangeText={(value) => {
              setAmount(value);
              clear('amount');
            }}
            error={errors.amount || undefined}
            quickAmounts={ELECTRICITY_AMOUNTS}
          />
        </Card>

        <TextField
          label="Phone number (optional)"
          placeholder="0803 451 8920"
          value={phone}
          onChangeText={(value) => {
            setPhone(digitsOnly(value).slice(0, 14));
            clear('phone');
          }}
          error={errors.phone || undefined}
          icon="cellphone"
          keyboardType="phone-pad"
          hint="Used for the payment token (when supported by the backend)."
        />
      </View>

      {disco ? (
        <PaymentConfirmSheet
          visible={sheet.visible}
          title="Confirm electricity payment"
          amountKobo={amountKobo}
          confirmLabel={`Pay ${formatKobo(amountKobo)}`}
          rows={[
            { label: 'Provider', value: disco.label },
            { label: 'Meter number', value: meterDigits },
            { label: 'Meter type', value: meterType === 'PREPAID' ? 'Prepaid' : 'Postpaid' },
            { label: 'Customer', value: customerName ?? 'Test customer' },
            { label: 'Fee', value: '₦0.00' },
          ]}
          note="Test mode: no real electricity payment is made."
          onCancel={sheet.close}
          onConfirm={(pin) =>
            sheet.confirm(pin, (p) =>
              services.payments.payElectricity({
                discoId: disco.id,
                meterNumber: meterDigits,
                meterType,
                amountKobo,
                phone: phone ? digitsOnly(phone) : undefined,
                pin: p,
                customerName: customerName ?? undefined,
              }),
            )
          }
        />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  footer: { gap: spacing.xs, paddingTop: spacing.md },
  secureNote: { textAlign: 'center', fontFamily: fonts.body, fontSize: 11.5, color: colors.textMuted },
  form: { gap: spacing.lg },
  label: { ...typography.labelLarge, fontSize: 13, color: colors.text, marginBottom: 6 },
  segment: {
    flexDirection: 'row',
    backgroundColor: colors.surfaceContainer,
    borderRadius: radius.sm,
    padding: 4,
    gap: 4,
  },
  segmentItem: { flex: 1, alignItems: 'center', paddingVertical: spacing.sm, borderRadius: radius.sm },
  segmentItemActive: { backgroundColor: colors.white },
  segmentText: { fontFamily: fonts.bodySemiBold, fontSize: 13, color: colors.textMuted },
  segmentTextActive: { color: colors.primary },
  verified: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  verifiedTitle: { fontFamily: fonts.bodySemiBold, fontSize: 11.5, color: colors.info },
  verifiedName: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.info, marginTop: 1 },
});
