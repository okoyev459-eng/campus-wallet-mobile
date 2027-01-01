import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { AppButton } from '@/components/ui/AppButton';
import { AppHeader } from '@/components/ui/AppHeader';
import { Card } from '@/components/ui/Card';
import { Icon } from '@/components/ui/Icon';
import { PaymentConfirmSheet } from '@/components/ui/PaymentConfirmSheet';
import { Screen } from '@/components/ui/Screen';
import { SelectField } from '@/components/ui/SelectField';
import { TestModeBanner } from '@/components/ui/TestModeBanner';
import { TextField } from '@/components/ui/TextField';
import { INTERNET_PROVIDERS } from '@/constants/services';
import { colors, fonts, radius, spacing, typography } from '@/constants/theme';
import { useConfirmPayment } from '@/hooks/useConfirmPayment';
import { services } from '@/services';
import { getErrorMessage } from '@/utils/errors';
import { formatKobo } from '@/utils/format';
import { isCustomerId } from '@/utils/validation';

const PROVIDER_OPTIONS = INTERNET_PROVIDERS.map((provider) => ({ label: provider.label, value: provider.id }));

export default function InternetScreen() {
  const router = useRouter();
  const sheet = useConfirmPayment();
  const [providerId, setProviderId] = useState<string | null>(null);
  const [customerId, setCustomerId] = useState('');
  const [planId, setPlanId] = useState<string | null>(null);
  const [customerName, setCustomerName] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [verifying, setVerifying] = useState(false);

  const provider = INTERNET_PROVIDERS.find((p) => p.id === providerId) ?? null;
  const plan = provider?.plans.find((p) => p.id === planId) ?? null;
  const cleanCustomerId = customerId.trim().toUpperCase();

  const clear = (key: string) => {
    if (errors[key] || customerName) {
      setErrors((prev) => ({ ...prev, [key]: '' }));
      if (key === 'customerId' || key === 'providerId') setCustomerName(null);
    }
  };

  const handleContinue = async () => {
    const next: Record<string, string> = {};
    if (!providerId) next.providerId = 'Select your internet provider.';
    if (!isCustomerId(cleanCustomerId)) next.customerId = 'Enter a valid customer ID (6 to 20 letters or numbers).';
    if (!plan) next.planId = 'Select a plan.';
    setErrors(next);
    if (Object.keys(next).length > 0 || !providerId) return;

    setVerifying(true);
    try {
      const result = await services.payments.validateInternetCustomer({ providerId, customerId: cleanCustomerId });
      setCustomerName(result.customerName);
      sheet.open();
    } catch (e) {
      setErrors((prev) => ({ ...prev, customerId: getErrorMessage(e, 'Could not verify this customer ID.') }));
    } finally {
      setVerifying(false);
    }
  };

  return (
    <Screen
      footer={
        <View style={styles.footer}>
          <AppButton
            title={plan?.priceKobo ? `Continue · ${formatKobo(plan.priceKobo)}` : 'Continue'}
            onPress={handleContinue}
            loading={verifying}
            icon="arrow-right"
          />
          <Text style={styles.secureNote}>We check the customer ID first, then you confirm with your PIN.</Text>
        </View>
      }
    >
      <AppHeader
        back
        title="Internet"
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/payments/bills'))}
      />

      <TestModeBanner compact text="TEST MODE · Customer check is simulated. IDs ending in 0000 fail the check." />

      <View style={styles.form}>
        <SelectField
          label="Internet provider"
          value={providerId}
          options={PROVIDER_OPTIONS}
          onChange={(value) => {
            setProviderId(value);
            setPlanId(null);
            clear('providerId');
          }}
          placeholder="Select your provider"
          error={errors.providerId || undefined}
          sheetTitle="Select internet provider"
        />

        <TextField
          label="Customer ID"
          placeholder="For example SPX1234567"
          value={customerId}
          onChangeText={(value) => {
            setCustomerId(value.toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 20));
            clear('customerId');
          }}
          error={errors.customerId || undefined}
          icon="account-outline"
          autoCapitalize="characters"
          autoCorrect={false}
          style={{ fontFamily: fonts.mono }}
        />

        {customerName ? (
          <Card variant="tinted" style={styles.verified}>
            <Icon name="check-circle" size={18} color={colors.info} />
            <View style={{ flex: 1 }}>
              <Text style={styles.verifiedTitle}>Customer verified</Text>
              <Text style={styles.verifiedName}>{customerName}</Text>
            </View>
          </Card>
        ) : null}

        {provider ? (
          <View>
            <Text style={styles.label}>Choose a plan</Text>
            <View style={styles.plans}>
              {provider.plans.map((item) => {
                const active = item.id === planId;
                return (
                  <Pressable
                    key={item.id}
                    onPress={() => {
                      setPlanId(item.id);
                      if (errors.planId) setErrors((prev) => ({ ...prev, planId: '' }));
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={`${item.label}, ${formatKobo(item.priceKobo ?? 0)}`}
                    accessibilityState={{ selected: active }}
                    style={[styles.plan, active && styles.planActive]}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.planLabel, active && { color: colors.onSuccessContainer }]}>{item.label}</Text>
                      <Text style={styles.planHint}>{item.hint}</Text>
                    </View>
                    <Text style={[styles.planPrice, active && { color: colors.primary }]}>
                      {formatKobo(item.priceKobo ?? 0)}
                    </Text>
                    {active ? <Icon name="check-circle" size={18} color={colors.primary} /> : null}
                  </Pressable>
                );
              })}
            </View>
            {errors.planId ? <Text style={styles.errorText}>{errors.planId}</Text> : null}
          </View>
        ) : (
          <Text style={styles.hint}>Select a provider to see its plans.</Text>
        )}
      </View>

      {provider && plan ? (
        <PaymentConfirmSheet
          visible={sheet.visible}
          title="Confirm internet payment"
          amountKobo={plan.priceKobo ?? 0}
          confirmLabel={`Pay ${formatKobo(plan.priceKobo ?? 0)}`}
          rows={[
            { label: 'Provider', value: provider.label },
            { label: 'Customer ID', value: cleanCustomerId },
            { label: 'Plan', value: `${plan.label}${plan.hint ? ` · ${plan.hint}` : ''}` },
            { label: 'Customer', value: customerName ?? 'Test customer' },
            { label: 'Fee', value: '₦0.00' },
          ]}
          note="Test mode: no real internet payment is made."
          onCancel={sheet.close}
          onConfirm={(pin) =>
            sheet.confirm(pin, (p) =>
              services.payments.payInternet({
                providerId: provider.id,
                customerId: cleanCustomerId,
                planId: plan.id,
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
  verified: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  verifiedTitle: { fontFamily: fonts.bodySemiBold, fontSize: 11.5, color: colors.info },
  verifiedName: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.info, marginTop: 1 },
  plans: { gap: spacing.sm },
  plan: {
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
  planActive: { borderColor: colors.primary, backgroundColor: colors.secondaryContainer },
  planLabel: { fontFamily: fonts.bodySemiBold, fontSize: 13.5, color: colors.text },
  planHint: { fontFamily: fonts.body, fontSize: 11, color: colors.textMuted, marginTop: 1 },
  planPrice: { fontFamily: fonts.bodyBold, fontSize: 13.5, color: colors.text },
  errorText: { marginTop: 6, fontFamily: fonts.bodyMedium, fontSize: 12, color: colors.error },
  hint: { ...typography.small },
});
