import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { AppHeader } from '@/components/ui/AppHeader';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { Icon, type IconName } from '@/components/ui/Icon';
import { Screen } from '@/components/ui/Screen';
import { TestModeBanner } from '@/components/ui/TestModeBanner';
import { colors, fonts, spacing, typography } from '@/constants/theme';

const BILLS: {
  title: string;
  subtitle: string;
  icon: IconName;
  href: '/payments/electricity' | '/payments/tv' | '/payments/internet';
}[] = [
  {
    title: 'Electricity',
    subtitle: 'Prepaid and postpaid meters. Check the meter, then pay.',
    icon: 'lightning-bolt-outline',
    href: '/payments/electricity',
  },
  {
    title: 'TV subscription',
    subtitle: 'DStv, GOtv and StarTimes plans.',
    icon: 'television',
    href: '/payments/tv',
  },
  {
    title: 'Internet',
    subtitle: 'Spectranet, Smile and Swift Networks plans.',
    icon: 'access-point',
    href: '/payments/internet',
  },
];

export default function BillsScreen() {
  const router = useRouter();

  return (
    <Screen>
      <AppHeader back title="Pay bills" onBack={() => (router.canGoBack() ? router.back() : router.replace('/home'))} />
      <TestModeBanner compact />

      <Text style={styles.lead}>Choose what you want to pay for.</Text>

      <View style={styles.list}>
        {BILLS.map((bill) => (
          <Card key={bill.title} onPress={() => router.push(bill.href)} accessibilityLabel={`Pay ${bill.title}`} style={styles.card}>
            <View style={styles.iconWrap}>
              <Icon name={bill.icon} size={22} color={colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>{bill.title}</Text>
              <Text style={styles.subtitle}>{bill.subtitle}</Text>
            </View>
            <Icon name="chevron-right" size={22} color={colors.textMuted} />
          </Card>
        ))}
      </View>

      <Card variant="tinted" style={styles.dues}>
        <View style={{ flex: 1 }}>
          <Text style={styles.duesTitle}>Campus collections</Text>
          <Text style={styles.duesText}>Faculty dues, hostel levy and other campus payments.</Text>
        </View>
        <Badge
          label="Open"
          tone="brand"
        />
      </Card>
      <Text
        style={styles.link}
        onPress={() => router.push('/collections')}
        accessibilityRole="button"
        accessibilityLabel="Open campus collections"
      >
        Go to campus collections →
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  lead: { ...typography.body, color: colors.textMuted, marginBottom: spacing.md },
  list: { gap: spacing.md },
  card: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  iconWrap: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.secondaryContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { ...typography.h3, fontSize: 16 },
  subtitle: { ...typography.small, marginTop: 2, lineHeight: 17 },
  dues: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.lg },
  duesTitle: { fontFamily: fonts.bodyBold, fontSize: 13.5, color: colors.info },
  duesText: { fontFamily: fonts.body, fontSize: 11.5, lineHeight: 16.5, color: colors.info, marginTop: 2 },
  link: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.primary, marginTop: spacing.md },
});
