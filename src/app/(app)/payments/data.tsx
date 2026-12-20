import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { AppButton } from '@/components/ui/AppButton';
import { AppHeader } from '@/components/ui/AppHeader';
import { Card } from '@/components/ui/Card';
import { Icon } from '@/components/ui/Icon';
import { PaymentConfirmSheet } from '@/components/ui/PaymentConfirmSheet';
import { Screen } from '@/components/ui/Screen';
import { TestModeBanner } from '@/components/ui/TestModeBanner';
import { TextField } from '@/components/ui/TextField';
import { DATA_BUNDLES, NETWORKS, type NetworkId } from '@/constants/services';
import { colors, fonts, radius, spacing, typography } from '@/constants/theme';
import { useAuth } from '@/features/auth/AuthProvider';
import { useConfirmPayment } from '@/hooks/useConfirmPayment';
import { services } from '@/services';
import { digitsOnly, formatKobo } from '@/utils/format';
import { isPhoneNG, toLocalPhone } from '@/utils/validation';

export default function DataScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const sheet = useConfirmPayment();
  const [network, setNetwork] = useState<NetworkId>('MTN');
  const [phone, setPhone] = useState(user?.phone ? toLocalPhone(user.phone) || digitsOnly(user.phone) : '');
  const [bundleId, setBundleId] = useState<string | null>(null);
  const [errors, setErrors] = useState<{ phone?: string; bundle?: string }>({});

  const bundles = DATA_BUNDLES.filter((bundle) => bundle.network === network);
  const selected = bundles.find((bundle) => bundle.id === bundleId) ?? null;
  const networkName = NETWORKS.find((n) => n.id === network)?.name ?? network;

  const handleContinue = () => {
    const next: { phone?: string; bundle?: string } = {};
    if (!isPhoneNG(phone)) next.phone = 'Enter a valid Nigerian phone number.';
    if (!selected) next.bundle = 'Select a data bundle.';
    setErrors(next);
    if (Object.keys(next).length > 0) return;
    sheet.open();
  };

  return (
    <Screen
      footer={
        <View style={styles.footer}>
          <AppButton
            title={selected ? `Continue · ${formatKobo(selected.priceKobo)}` : 'Continue'}
            onPress={handleContinue}
            icon="arrow-right"
          />
          <Text style={styles.secureNote}>You will confirm with your transaction PIN</Text>
        </View>
      }
    >
      <AppHeader back title="Buy data" onBack={() => (router.canGoBack() ? router.back() : router.replace('/home'))} />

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
                  onPress={() => {
                    setNetwork(item.id);
                    setBundleId(null);
                    setErrors((prev) => ({ ...prev, bundle: undefined }));
                  }}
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
        />

        <View>
          <Text style={styles.label}>Data bundle</Text>
          <View style={styles.bundles}>
            {bundles.map((bundle) => {
              const active = bundle.id === bundleId;
              return (
                <Pressable
                  key={bundle.id}
                  onPress={() => {
                    setBundleId(bundle.id);
                    if (errors.bundle) setErrors((prev) => ({ ...prev, bundle: undefined }));
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={`${bundle.size} for ${bundle.validity}, ${formatKobo(bundle.priceKobo)}`}
                  accessibilityState={{ selected: active }}
                  style={[styles.bundle, active && styles.bundleActive]}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.bundleSize, active && { color: colors.onSuccessContainer }]}>{bundle.size}</Text>
                    <Text style={styles.bundleValidity}>Valid for {bundle.validity}</Text>
                  </View>
                  <Text style={[styles.bundlePrice, active && { color: colors.primary }]}>
                    {formatKobo(bundle.priceKobo)}
                  </Text>
                  {active ? <Icon name="check-circle" size={18} color={colors.primary} /> : null}
                </Pressable>
              );
            })}
          </View>
          {errors.bundle ? <Text style={styles.errorText}>{errors.bundle}</Text> : null}
        </View>

        <Card variant="tinted">
          <Text style={styles.tipText}>
            Test mode: data bundles and prices are sample values. The real catalogue must come from the backend.
          </Text>
        </Card>
      </View>

      {selected ? (
        <PaymentConfirmSheet
          visible={sheet.visible}
          title="Confirm data purchase"
          amountKobo={selected.priceKobo}
          confirmLabel={`Pay ${formatKobo(selected.priceKobo)}`}
          rows={[
            { label: 'Network', value: networkName },
            { label: 'Phone number', value: toLocalPhone(phone) || phone },
            { label: 'Bundle', value: `${selected.size} · ${selected.validity}` },
            { label: 'Fee', value: '₦0.00' },
          ]}
          note="Test mode: the data purchase is simulated. No real data is sent."
          onCancel={sheet.close}
          onConfirm={(pin) =>
            sheet.confirm(pin, (p) => services.payments.buyData({ network, phone, bundleId: selected.id, pin: p }))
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
  bundles: { gap: spacing.sm },
  bundle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.outline,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  bundleActive: { borderColor: colors.primary, backgroundColor: colors.secondaryContainer },
  bundleSize: { fontFamily: fonts.displayBold, fontSize: 16, color: colors.text },
  bundleValidity: { fontFamily: fonts.body, fontSize: 11.5, color: colors.textMuted, marginTop: 1 },
  bundlePrice: { fontFamily: fonts.bodyBold, fontSize: 14, color: colors.text },
  errorText: { marginTop: 6, fontFamily: fonts.bodyMedium, fontSize: 12, color: colors.error },
  tipText: { fontFamily: fonts.bodyMedium, fontSize: 11.5, lineHeight: 17, color: colors.info },
});
