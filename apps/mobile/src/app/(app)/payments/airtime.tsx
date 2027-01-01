import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { AmountField } from '@/components/ui/AmountField';
import { AppButton } from '@/components/ui/AppButton';
import { AppHeader } from '@/components/ui/AppHeader';
import { Card } from '@/components/ui/Card';
import { KeyValueRow } from '@/components/ui/Basics';
import { PaymentConfirmSheet } from '@/components/ui/PaymentConfirmSheet';
import { Screen } from '@/components/ui/Screen';
import { TestModeBanner } from '@/components/ui/TestModeBanner';
import { TextField } from '@/components/ui/TextField';
import { AIRTIME_AMOUNTS, NETWORKS, type NetworkId } from '@/constants/services';
import { colors, fonts, radius, spacing, typography } from '@/constants/theme';
import { useAuth } from '@/features/auth/AuthProvider';
import { useConfirmPayment } from '@/hooks/useConfirmPayment';
import { services } from '@/services';
import { digitsOnly, formatKobo, parseNairaToKobo } from '@/utils/format';
import { amountError, isPhoneNG, toLocalPhone } from '@/utils/validation';

export default function AirtimeScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const sheet = useConfirmPayment();
  const [network, setNetwork] = useState<NetworkId>('MTN');
  const [phone, setPhone] = useState(user?.phone ? toLocalPhone(user.phone) || digitsOnly(user.phone) : '');
  const [amount, setAmount] = useState('500');
  const [errors, setErrors] = useState<{ phone?: string; amount?: string }>({});

  const amountKobo = parseNairaToKobo(amount) ?? 0;
  const networkName = NETWORKS.find((n) => n.id === network)?.name ?? network;

  const handleContinue = () => {
    const next: { phone?: string; amount?: string } = {};
    if (!isPhoneNG(phone)) next.phone = 'Enter a valid Nigerian phone number.';
    const amountErr = amountError(amount, { minKobo: 5000, label: 'Airtime' });
    if (amountErr) next.amount = amountErr;
    setErrors(next);
    if (Object.keys(next).length > 0) return;
    sheet.open();
  };

  return (
    <Screen
      footer={
        <View style={styles.footer}>
          <AppButton title="Continue" onPress={handleContinue} icon="arrow-right" />
          <Text style={styles.secureNote}>You will confirm with your transaction PIN</Text>
        </View>
      }
    >
      <AppHeader back title="Buy airtime" onBack={() => (router.canGoBack() ? router.back() : router.replace('/home'))} />

      <TestModeBanner compact />

      <View style={styles.form}>
        <View>
          <Text style={styles.label}>Network</Text>
          <View style={styles.networks}>
            {NETWORKS.map((item) => {
              const active = item.id === network;
              return (
                <Pressable
                  key={item.id}
                  onPress={() => setNetwork(item.id)}
                  accessibilityRole="button"
                  accessibilityLabel={item.name}
                  accessibilityState={{ selected: active }}
                  style={[styles.network, active && styles.networkActive]}
                >
                  <View style={[styles.networkBadge, { backgroundColor: item.bg }]}>
                    <Text style={[styles.networkInitial, { color: item.color }]}>{item.name.slice(0, 1)}</Text>
                  </View>
                  <Text style={[styles.networkName, active && styles.networkNameActive]}>{item.name}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <TextField
          label="Phone number"
          placeholder="0803 451 8920"
          value={phone}
          onChangeText={(value) => {
            setPhone(digitsOnly(value).slice(0, 14));
            if (errors.phone) setErrors((prev) => ({ ...prev, phone: undefined }));
          }}
          error={errors.phone}
          icon="cellphone"
          keyboardType="phone-pad"
          hint="The airtime goes to this number."
        />

        <Card>
          <AmountField
            label="Amount"
            value={amount}
            onChangeText={(value) => {
              setAmount(value);
              if (errors.amount) setErrors((prev) => ({ ...prev, amount: undefined }));
            }}
            error={errors.amount}
            quickAmounts={AIRTIME_AMOUNTS}
          />
        </Card>

        <Card style={styles.breakdown}>
          <KeyValueRow label="Amount" value={formatKobo(amountKobo)} />
          <KeyValueRow label="Fee" value="₦0.00" tint={colors.onSuccessContainer} />
          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>Total debit</Text>
            <Text style={styles.totalValue}>{formatKobo(amountKobo)}</Text>
          </View>
        </Card>
      </View>

      <PaymentConfirmSheet
        visible={sheet.visible}
        title="Confirm airtime purchase"
        amountKobo={amountKobo}
        confirmLabel={`Pay ${formatKobo(amountKobo)}`}
        rows={[
          { label: 'Network', value: networkName },
          { label: 'Phone number', value: toLocalPhone(phone) || phone },
          { label: 'Fee', value: '₦0.00' },
        ]}
        note="Test mode: the airtime purchase is simulated. No real airtime is sent."
        onCancel={sheet.close}
        onConfirm={(pin) =>
          sheet.confirm(pin, (p) =>
            services.payments.buyAirtime({ network, phone, amountKobo, pin: p }),
          )
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  footer: { gap: spacing.xs, paddingTop: spacing.md },
  secureNote: { textAlign: 'center', fontFamily: fonts.body, fontSize: 11.5, color: colors.textMuted },
  form: { gap: spacing.lg },
  label: { ...typography.labelLarge, fontSize: 13, color: colors.text, marginBottom: 6 },
  networks: { flexDirection: 'row', gap: spacing.sm },
  network: {
    flex: 1,
    alignItems: 'center',
    gap: 6,
    paddingVertical: spacing.md,
    paddingHorizontal: 4,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.outline,
    backgroundColor: colors.surface,
  },
  networkActive: { borderColor: colors.primary, backgroundColor: colors.secondaryContainer },
  networkBadge: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  networkInitial: { fontFamily: fonts.displayBold, fontSize: 15 },
  networkName: { fontFamily: fonts.bodySemiBold, fontSize: 11.5, color: colors.text },
  networkNameActive: { color: colors.primary },
  breakdown: { paddingVertical: spacing.sm },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: spacing.sm },
  totalLabel: { fontFamily: fonts.bodyBold, fontSize: 14, color: colors.text },
  totalValue: { fontFamily: fonts.displayBold, fontSize: 19, color: colors.primary },
});
