import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { AppButton } from '@/components/ui/AppButton';
import { AppHeader } from '@/components/ui/AppHeader';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { Icon, type IconName } from '@/components/ui/Icon';
import { Screen } from '@/components/ui/Screen';
import { TestModeBanner } from '@/components/ui/TestModeBanner';
import { colors, fonts, gradients, radius, shadow, spacing, typography } from '@/constants/theme';
import { useWallet } from '@/features/wallet/WalletProvider';
import { formatAccountNumber, formatKobo } from '@/utils/format';

function RuleCard({ icon, title, text }: { icon: IconName; title: string; text: string }) {
  return (
    <View style={styles.ruleCard}>
      <View style={styles.ruleIcon}>
        <Icon name={icon} size={17} color={colors.primary} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.ruleTitle}>{title}</Text>
        <Text style={styles.ruleText}>{text}</Text>
      </View>
    </View>
  );
}

export default function OfflineHubScreen() {
  const router = useRouter();
  const { wallet } = useWallet();

  return (
    <Screen contentStyle={styles.content}>
      <AppHeader
        back
        title="Offline transfer"
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/home'))}
        right={<Badge label="QR code" tone="brand" icon="qrcode" />}
      />

      <TestModeBanner compact />

      {/* Main wallet strip (above the vault) */}
      <View style={styles.mainStrip}>
        <View style={styles.mainLeft}>
          <View style={styles.mainIcon}>
            <Icon name="wallet-outline" size={18} color={colors.primary} />
          </View>
          <View>
            <Text style={styles.mainLabel}>Main Wallet</Text>
            <Text style={styles.mainAccount}>{formatAccountNumber(wallet?.accountNumber ?? '0123456789')}</Text>
          </View>
        </View>
        <Text style={styles.mainAmount}>{wallet ? formatKobo(wallet.mainKobo) : '—'}</Text>
      </View>

      {/* Offline vault card (below main balance) */}
      <LinearGradient
        colors={[...gradients.hero]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.vaultCard}
      >
        <View style={styles.vaultTop}>
          <View style={styles.vaultPill}>
            <Icon name="wifi-off" size={14} color={colors.white} />
            <Text style={styles.vaultPillText}>Offline Vault</Text>
          </View>
          <Pressable
            onPress={() => router.push('/offline/move-to-vault')}
            accessibilityRole="button"
            accessibilityLabel="Move money from wallet to Offline Vault"
            style={({ pressed }) => [styles.moveChip, pressed && { opacity: 0.85 }]}
          >
            <Icon name="plus" size={14} color={colors.heroMid} />
            <Text style={styles.moveChipText}>Move from wallet</Text>
          </Pressable>
        </View>
        <Text style={styles.vaultAmount}>{wallet ? formatKobo(wallet.vaultKobo) : '—'}</Text>
        <Text style={styles.vaultSub}>Money received by QR code comes into this vault.</Text>
      </LinearGradient>

      {/* Notice */}
      <Card variant="tinted">
        <View style={styles.noticeRow}>
          <Icon name="qrcode" size={18} color={colors.info} />
          <Text style={styles.noticeText}>
            Offline transfer uses a QR code. You generate it. The other person scans it with their phone.
          </Text>
        </View>
      </Card>

      {/* Send: show QR */}
      <Card style={styles.actionCard}>
        <View style={styles.actionHead}>
          <View style={styles.actionIcon}>
            <Icon name="qrcode-plus" size={22} color={colors.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.actionTitle}>Send money with a QR code</Text>
            <Text style={styles.actionText}>
              Create a QR code from your Offline Vault. Money leaves your vault when the other person scans the code.
            </Text>
          </View>
        </View>
        <AppButton
          title="Generate new QR code"
          onPress={() => router.push('/offline/generate')}
          icon="qrcode"
          style={{ marginTop: spacing.md }}
        />
      </Card>

      {/* Receive: scan QR */}
      <Card style={styles.actionCard}>
        <View style={styles.actionHead}>
          <View style={[styles.actionIcon, { backgroundColor: colors.surfaceContainer }]}>
            <Icon name="qrcode-scan" size={21} color={colors.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.actionTitle}>Receive money by scanning</Text>
            <Text style={styles.actionText}>
              Scan another student&apos;s QR code with your phone. The money enters your Offline Vault.
            </Text>
          </View>
        </View>
        <AppButton
          title="Scan QR code"
          onPress={() => router.push('/offline/scan')}
          variant="secondary"
          icon="camera-outline"
          style={{ marginTop: spacing.md }}
        />
      </Card>

      {/* Rules */}
      <RuleCard
        icon="sync"
        title="Queued for reconnect"
        text="Funds leave your Offline Vault when the other person scans the code. The transfer syncs when network returns."
      />
      <RuleCard
        icon="wallet-outline"
        title="Money entered by QR goes to the vault"
        text='All QR money comes into the Offline Vault. To move money from your Main Wallet to your vault, use "Move from wallet".'
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.md },
  mainStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.outline,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  mainLeft: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flex: 1 },
  mainIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.secondaryContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mainLabel: { fontFamily: fonts.bodySemiBold, fontSize: 13.5, color: colors.text },
  mainAccount: { fontFamily: fonts.mono, fontSize: 10.5, color: colors.textMuted, marginTop: 1 },
  mainAmount: { fontFamily: fonts.displayBold, fontSize: 15, color: colors.text },
  vaultCard: { borderRadius: radius.xxl, padding: spacing.lg, ...shadow.hero },
  vaultTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm, marginBottom: spacing.sm },
  vaultPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: radius.full,
    backgroundColor: 'rgba(255,255,255,0.12)',
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
  },
  vaultPillText: { fontFamily: fonts.bodySemiBold, fontSize: 11.5, color: colors.white },
  moveChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    borderRadius: radius.full,
    backgroundColor: colors.lavender,
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
    minHeight: 30,
  },
  moveChipText: { fontFamily: fonts.bodyBold, fontSize: 11.5, color: colors.heroMid },
  vaultAmount: { fontFamily: fonts.displayExtraBold, fontSize: 32, lineHeight: 38, color: colors.white },
  vaultSub: { fontFamily: fonts.body, fontSize: 12, lineHeight: 17, color: '#DDD6FE', marginTop: 4 },
  noticeRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  noticeText: { flex: 1, fontFamily: fonts.bodyMedium, fontSize: 12, lineHeight: 17, color: colors.info },
  actionCard: { padding: spacing.lg },
  actionHead: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  actionIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.secondaryContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionTitle: { ...typography.title, fontSize: 15 },
  actionText: { ...typography.small, lineHeight: 17, marginTop: 2 },
  ruleCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.outline,
    backgroundColor: colors.surface,
    padding: spacing.md,
  },
  ruleIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.secondaryContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ruleTitle: { fontFamily: fonts.bodySemiBold, fontSize: 12.5, color: colors.text },
  ruleText: { fontFamily: fonts.body, fontSize: 11.5, lineHeight: 16.5, color: colors.textMuted, marginTop: 1 },
});
