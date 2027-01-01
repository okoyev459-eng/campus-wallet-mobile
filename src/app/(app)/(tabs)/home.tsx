import { useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { TransactionRow } from '@/components/TransactionRow';
import { AppButton } from '@/components/ui/AppButton';
import { Avatar, SectionTitle } from '@/components/ui/Basics';
import { Badge } from '@/components/ui/Badge';
import { cardStyles } from '@/components/ui/Card';
import { Icon, type IconName } from '@/components/ui/Icon';
import { Screen } from '@/components/ui/Screen';
import { TestModeBanner } from '@/components/ui/TestModeBanner';
import { colors, fonts, gradients, radius, shadow, spacing, typography } from '@/constants/theme';
import { useAuth } from '@/features/auth/AuthProvider';
import { useWallet } from '@/features/wallet/WalletProvider';
import { formatAccountNumber, formatKobo } from '@/utils/format';

const SERVICES: { label: string; icon: IconName; href: '/payments/airtime' | '/payments/data' | '/payments/bills' | '/collections' }[] = [
  { label: 'Airtime', icon: 'cellphone', href: '/payments/airtime' },
  { label: 'Data', icon: 'wifi', href: '/payments/data' },
  { label: 'Bills', icon: 'lightning-bolt-outline', href: '/payments/bills' },
  { label: 'Dues', icon: 'school-outline', href: '/collections' },
];

function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning,';
  if (hour < 17) return 'Good afternoon,';
  return 'Good evening,';
}

export default function HomeScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { wallet, transactions, unreadCount, loading, refreshing, error, refresh, reload } = useWallet();
  const [balanceHidden, setBalanceHidden] = useState(false);

  const name = user?.fullName ?? 'Student';
  const mainBalance = wallet ? formatKobo(wallet.mainKobo) : '—';
  const vaultBalance = wallet ? formatKobo(wallet.vaultKobo) : '—';
  const recent = transactions.slice(0, 3);

  if (loading && !wallet) {
    return (
      <Screen contentStyle={styles.centered}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={styles.loadingText}>Loading your wallet…</Text>
      </Screen>
    );
  }

  if (error && !wallet) {
    return (
      <Screen contentStyle={styles.centered}>
        <Icon name="cloud-off-outline" size={42} color={colors.textMuted} />
        <Text style={styles.errorText}>{error}</Text>
        <AppButton title="Try again" onPress={reload} small />
      </Screen>
    );
  }

  return (
    <Screen
      contentStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.primary} />}
    >
      <TestModeBanner compact />

      {/* Top header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Avatar name={name} size={44} />
          <View>
            <Text style={styles.greeting}>{greeting()}</Text>
            <Text style={styles.name}>{name}</Text>
          </View>
        </View>
        <View style={styles.headerActions}>
          <Pressable
            onPress={() => router.push('/notifications')}
            accessibilityRole="button"
            accessibilityLabel={`Notifications${unreadCount ? `, ${unreadCount} unread` : ''}`}
            style={styles.iconBtn}
          >
            <Icon name="bell-outline" size={20} color={colors.primary} />
            {unreadCount > 0 ? <View style={styles.dot} /> : null}
          </Pressable>
          <Pressable
            onPress={() => router.push('/profile/security')}
            accessibilityRole="button"
            accessibilityLabel="Security settings"
            style={styles.iconBtn}
          >
            <Icon name="fingerprint" size={20} color={colors.primary} />
          </Pressable>
        </View>
      </View>

      {/* Main wallet card */}
      <LinearGradient
        colors={[...gradients.hero]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.walletCard}
      >
        <View style={styles.walletTop}>
          <View style={styles.walletPill}>
            <Icon name="wallet-outline" size={14} color={colors.white} />
            <Text style={styles.walletPillText}>Main Wallet</Text>
          </View>
          <Pressable
            onPress={() => setBalanceHidden((prev) => !prev)}
            accessibilityRole="button"
            accessibilityLabel={balanceHidden ? 'Show balance' : 'Hide balance'}
            style={styles.hideBtn}
          >
            <Icon name={balanceHidden ? 'eye-outline' : 'eye-off-outline'} size={15} color={colors.white} />
            <Text style={styles.hideText}>{balanceHidden ? 'Show' : 'Hide'}</Text>
          </Pressable>
        </View>

        <Text style={styles.balance} accessibilityLabel={`Main wallet balance ${balanceHidden ? 'hidden' : mainBalance}`}>
          {balanceHidden ? '••••••••' : mainBalance}
        </Text>
        <Text style={styles.account}>Account · {formatAccountNumber(wallet?.accountNumber ?? user?.accountNumber ?? '')}</Text>

        <View style={styles.quickRow}>
          <Pressable
            onPress={() => router.push('/send')}
            accessibilityRole="button"
            accessibilityLabel="Send money, online transfer"
            style={({ pressed }) => [styles.quickAction, pressed && styles.pressed]}
          >
            <View style={[styles.quickIcon, { backgroundColor: colors.lavender }]}>
              <Icon name="arrow-top-right" size={18} color={colors.heroMid} />
            </View>
            <View style={styles.quickText}>
              <Text style={styles.quickTitle}>Send money</Text>
              <Text style={styles.quickSub}>Online transfer</Text>
            </View>
          </Pressable>
          <Pressable
            onPress={() => router.push('/offline')}
            accessibilityRole="button"
            accessibilityLabel="Offline QR, no network needed"
            style={({ pressed }) => [styles.quickAction, pressed && styles.pressed]}
          >
            <View style={[styles.quickIcon, { backgroundColor: 'rgba(255,255,255,0.16)' }]}>
              <Icon name="qrcode" size={18} color={colors.white} />
            </View>
            <View style={styles.quickText}>
              <Text style={styles.quickTitle}>Offline QR</Text>
              <Text style={styles.quickSub}>No network needed</Text>
            </View>
          </Pressable>
        </View>
      </LinearGradient>

      {/* Offline Vault */}
      <Pressable
        onPress={() => router.push('/offline')}
        accessibilityRole="button"
        accessibilityLabel={`Offline Vault balance ${vaultBalance}`}
        style={({ pressed }) => [styles.vaultCard, pressed && styles.pressed]}
      >
        <View style={styles.vaultTop}>
          <View style={styles.vaultTitleRow}>
            <View style={styles.vaultIcon}>
              <Icon name="wifi-off" size={18} color={colors.onSuccessContainer} />
            </View>
            <Text style={styles.vaultTitle}>Offline Vault</Text>
          </View>
          <Badge label="QR transfer" icon="qrcode" tone="brand" />
        </View>
        <View style={styles.vaultBottom}>
          <View style={{ flex: 1 }}>
            <Text style={styles.vaultAmount} accessibilityLabel={balanceHidden ? 'Offline vault balance hidden' : undefined}>
              {balanceHidden ? '••••••••' : vaultBalance}
            </Text>
            <Text style={styles.vaultSub}>Send with a QR code when there is no network</Text>
          </View>
          <View style={styles.vaultArrow}>
            <Icon name="arrow-right" size={18} color={colors.white} />
          </View>
        </View>
      </Pressable>

      {/* Services row */}
      <View style={styles.services}>
        {SERVICES.map((service) => (
          <Pressable
            key={service.label}
            onPress={() => router.push(service.href)}
            accessibilityRole="button"
            accessibilityLabel={service.label}
            style={({ pressed }) => [styles.serviceTile, pressed && styles.pressed]}
          >
            <View style={styles.serviceIcon}>
              <Icon name={service.icon} size={20} color={colors.primary} />
            </View>
            <Text style={styles.serviceLabel}>{service.label}</Text>
          </Pressable>
        ))}
      </View>

      {/* Security reminder */}
      <Pressable
        onPress={() => router.push('/profile/security')}
        accessibilityRole="button"
        accessibilityLabel="Your account is protected. Open security settings."
        style={({ pressed }) => [styles.securityCard, pressed && styles.pressed]}
      >
        <View style={styles.securityLeft}>
          <View style={styles.securityIcon}>
            <Icon name="shield-check-outline" size={20} color={colors.onSuccessContainer} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.securityTitle}>Your account is protected</Text>
            <Text style={styles.securitySub}>Transaction PIN and biometrics are on</Text>
          </View>
        </View>
        <Icon name="chevron-right" size={20} color={colors.textMuted} />
      </Pressable>

      {/* Recent transactions */}
      <View>
        <SectionTitle title="Recent transactions" actionLabel="See all" onAction={() => router.push('/history')} />
        <View style={cardStyles.list}>
          {recent.length === 0 ? (
            <Text style={styles.emptyText}>No transactions yet. Your payments will show here.</Text>
          ) : (
            recent.map((tx, index) => (
              <View key={tx.id}>
                {index > 0 ? <View style={cardStyles.divider} /> : null}
                <TransactionRow tx={tx} onPress={() => router.push({ pathname: '/receipt/[id]', params: { id: tx.id } })} />
              </View>
            ))
          )}
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingBottom: 108, gap: spacing.lg },
  centered: { alignItems: 'center', justifyContent: 'center', gap: spacing.md },
  loadingText: { ...typography.body, color: colors.textMuted },
  errorText: { ...typography.body, color: colors.textMuted, textAlign: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, flex: 1 },
  greeting: { ...typography.small, fontSize: 12 },
  name: { ...typography.h3, fontSize: 17, fontFamily: fonts.displayBold },
  headerActions: { flexDirection: 'row', gap: spacing.sm },
  iconBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 1,
    borderColor: colors.outline,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: {
    position: 'absolute',
    top: 9,
    right: 10,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.error,
    borderWidth: 1,
    borderColor: colors.white,
  },
  walletCard: {
    borderRadius: radius.xxl,
    padding: spacing.xl,
    ...shadow.hero,
  },
  walletTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  walletPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: radius.full,
    backgroundColor: 'rgba(255,255,255,0.12)',
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
  },
  walletPillText: { fontFamily: fonts.bodySemiBold, fontSize: 11.5, color: colors.white },
  hideBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: radius.full,
    backgroundColor: 'rgba(255,255,255,0.12)',
    paddingHorizontal: spacing.sm,
    paddingVertical: 5,
    minHeight: 30,
  },
  hideText: { fontFamily: fonts.bodySemiBold, fontSize: 11.5, color: colors.white },
  balance: {
    fontFamily: fonts.displayExtraBold,
    fontSize: 33,
    lineHeight: 40,
    letterSpacing: -0.5,
    color: colors.white,
    marginTop: spacing.md,
  },
  account: { fontFamily: fonts.mono, fontSize: 12.5, color: '#DDD6FE', marginTop: 2, marginBottom: spacing.lg },
  quickRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.16)',
    paddingTop: spacing.md,
  },
  quickAction: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: 'rgba(255,255,255,0.10)',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    minHeight: 52,
  },
  quickIcon: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  quickText: { flexShrink: 1 },
  quickTitle: { fontFamily: fonts.bodyBold, fontSize: 12.5, color: colors.white },
  quickSub: { fontFamily: fonts.body, fontSize: 10, color: '#DDD6FE' },
  pressed: { opacity: 0.85 },
  vaultCard: {
    borderRadius: radius.xxl,
    borderWidth: 1,
    borderColor: colors.outline,
    backgroundColor: colors.surface,
    padding: spacing.lg,
    gap: spacing.md,
    ...shadow.card,
  },
  vaultTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.sm },
  vaultTitleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  vaultIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.secondaryContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  vaultTitle: { ...typography.title },
  vaultBottom: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.md },
  vaultAmount: { fontFamily: fonts.displayExtraBold, fontSize: 26, lineHeight: 32, color: colors.text },
  vaultSub: { ...typography.small, marginTop: 2, lineHeight: 17 },
  vaultArrow: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  services: { flexDirection: 'row', gap: spacing.sm },
  serviceTile: {
    flex: 1,
    alignItems: 'center',
    gap: 6,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.outline,
    backgroundColor: colors.surfaceLow,
    paddingVertical: spacing.md,
    paddingHorizontal: 4,
  },
  serviceIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.secondaryContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  serviceLabel: { fontFamily: fonts.bodySemiBold, fontSize: 11.5, color: colors.text },
  securityCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.outline,
    backgroundColor: colors.surface,
    padding: spacing.md,
  },
  securityLeft: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, flex: 1 },
  securityIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.successContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  securityTitle: { fontFamily: fonts.bodyBold, fontSize: 13.5, color: colors.text },
  securitySub: { ...typography.small, marginTop: 1 },
  emptyText: { ...typography.small, textAlign: 'center', padding: spacing.xl, lineHeight: 18 },
});
