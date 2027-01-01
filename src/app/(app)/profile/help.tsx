import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { AppButton } from '@/components/ui/AppButton';
import { AppHeader } from '@/components/ui/AppHeader';
import { Card } from '@/components/ui/Card';
import { Icon } from '@/components/ui/Icon';
import { Screen } from '@/components/ui/Screen';
import { TestModeBanner } from '@/components/ui/TestModeBanner';
import { TextField } from '@/components/ui/TextField';
import { colors, fonts, radius, spacing, typography } from '@/constants/theme';

const FAQS = [
  {
    q: 'How do I send money to a bank account?',
    a: 'Open Send, choose the bank, enter the 10-digit account number and the amount. Check the account name, then confirm with your transaction PIN or biometrics.',
  },
  {
    q: 'What is the Offline Vault?',
    a: 'The Offline Vault holds money for QR payments. Move money from your Main Wallet to the vault before you create a QR code. QR money you receive also enters the vault.',
  },
  {
    q: 'How does an offline QR payment work?',
    a: 'You generate a QR code for an amount from your Offline Vault. The other person scans it with Campus Wallet. The money enters their Offline Vault. The transfer syncs when network returns.',
  },
  {
    q: 'Why was my transfer pending or failed?',
    a: 'A pending transfer is waiting for the bank to confirm. A failed transfer did not go through and no money left your wallet. Open the receipt to see the latest status from the backend.',
  },
  {
    q: 'Is this app moving real money?',
    a: 'No. This is the development build. All balances, payments and receipts use test data. No real money moves.',
  },
];

export default function HelpScreen() {
  const router = useRouter();
  const [openIndex, setOpenIndex] = useState<number | null>(0);
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const handleSubmit = () => {
    setNotice(null);
    if (subject.trim().length < 3) {
      setFormError('Enter a short subject.');
      return;
    }
    if (message.trim().length < 10) {
      setFormError('Describe the problem in at least 10 characters.');
      return;
    }
    setFormError(null);
    // Support tickets are not connected in this build. Nothing is sent to a server.
    setNotice(
      'Test mode: your message was not sent. Support tickets need a backend endpoint. Use the contact details above.',
    );
  };

  return (
    <Screen>
      <AppHeader
        back
        title="Help and support"
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/profile'))}
      />

      <TestModeBanner compact />

      <Text style={styles.sectionTitle}>Frequently asked questions</Text>
      <View style={styles.faqList}>
        {FAQS.map((faq, index) => {
          const open = openIndex === index;
          return (
            <Pressable
              key={faq.q}
              onPress={() => setOpenIndex(open ? null : index)}
              accessibilityRole="button"
              accessibilityLabel={`${faq.q}${open ? ', expanded' : ''}`}
              accessibilityState={{ expanded: open }}
              style={[styles.faq, open && styles.faqOpen]}
            >
              <View style={styles.faqHead}>
                <Text style={styles.faqQ}>{faq.q}</Text>
                <Icon name={open ? 'chevron-up' : 'chevron-down'} size={20} color={colors.textMuted} />
              </View>
              {open ? <Text style={styles.faqA}>{faq.a}</Text> : null}
            </Pressable>
          );
        })}
      </View>

      <Text style={styles.sectionTitle}>Contact support</Text>
      <Card style={styles.contact}>
        <View style={styles.contactRow}>
          <View style={styles.contactIcon}>
            <Icon name="email-outline" size={18} color={colors.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.contactLabel}>Email (test)</Text>
            <Text style={styles.contactValue}>support@campuswallet.ng</Text>
          </View>
        </View>
        <View style={styles.contactRow}>
          <View style={styles.contactIcon}>
            <Icon name="phone-outline" size={18} color={colors.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.contactLabel}>Phone (test)</Text>
            <Text style={styles.contactValue}>+234 800 000 0000</Text>
          </View>
        </View>
        <Text style={styles.contactNote}>
          Support hours: Monday to Friday, 8:00 AM to 6:00 PM (WAT). Test contact details only.
        </Text>
      </Card>

      <Text style={styles.sectionTitle}>Report a problem</Text>
      <Card style={styles.form}>
        <TextField
          label="Subject"
          placeholder="For example: Airtime purchase did not show"
          value={subject}
          onChangeText={(value) => {
            setSubject(value);
            if (formError) setFormError(null);
          }}
          maxLength={80}
        />
        <TextField
          label="Describe the problem"
          placeholder="Tell us what happened and when."
          value={message}
          onChangeText={(value) => {
            setMessage(value);
            if (formError) setFormError(null);
          }}
          multiline
          numberOfLines={4}
          style={styles.messageInput}
          maxLength={600}
        />
        {formError ? (
          <Text style={styles.error} accessibilityLiveRegion="polite">
            {formError}
          </Text>
        ) : null}
        {notice ? (
          <View style={styles.noticeBox} accessibilityLiveRegion="polite">
            <Icon name="information-outline" size={18} color={colors.info} />
            <Text style={styles.noticeText}>{notice}</Text>
          </View>
        ) : null}
        <AppButton title="Submit (test, not sent)" onPress={handleSubmit} variant="secondary" icon="send-outline" />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  sectionTitle: { ...typography.h3, fontSize: 15, marginBottom: spacing.sm, marginTop: spacing.xs },
  faqList: { gap: spacing.sm, marginBottom: spacing.lg },
  faq: {
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.outline,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
  },
  faqOpen: { borderColor: colors.infoBorder, backgroundColor: colors.surfaceTint },
  faqHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  faqQ: { flex: 1, fontFamily: fonts.bodySemiBold, fontSize: 13.5, lineHeight: 19, color: colors.text },
  faqA: { ...typography.body, color: colors.textMuted, lineHeight: 20, marginTop: spacing.sm },
  contact: { gap: spacing.md, marginBottom: spacing.lg },
  contactRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  contactIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.secondaryContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  contactLabel: { ...typography.small, fontSize: 11 },
  contactValue: { fontFamily: fonts.bodySemiBold, fontSize: 13.5, color: colors.text, marginTop: 1 },
  contactNote: { ...typography.small, lineHeight: 17 },
  form: { gap: spacing.md, padding: spacing.lg },
  messageInput: { minHeight: 96, textAlignVertical: 'top' },
  error: { ...typography.small, color: colors.error },
  noticeBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    backgroundColor: colors.infoContainer,
    borderWidth: 1,
    borderColor: colors.infoBorder,
    borderRadius: radius.sm,
    padding: spacing.md,
  },
  noticeText: { flex: 1, fontFamily: fonts.bodyMedium, fontSize: 11.5, lineHeight: 17, color: colors.info },
});
