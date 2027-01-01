import { Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { AppButton } from '@/components/ui/AppButton';
import { AppHeader } from '@/components/ui/AppHeader';
import { EmptyState } from '@/components/ui/EmptyState';
import { Icon, type IconName } from '@/components/ui/Icon';
import { Screen } from '@/components/ui/Screen';
import { TestModeBanner } from '@/components/ui/TestModeBanner';
import { colors, fonts, radius, spacing, typography } from '@/constants/theme';
import { useWallet } from '@/features/wallet/WalletProvider';
import type { AppNotification } from '@/types/api';
import { formatDateTime } from '@/utils/format';

const KIND_ICON: Record<AppNotification['kind'], IconName> = {
  transaction: 'swap-horizontal',
  security: 'shield-check-outline',
  dues: 'school-outline',
  system: 'information-outline',
};

export default function NotificationsScreen() {
  const router = useRouter();
  const { notifications, unreadCount, refreshing, refresh, markNotificationRead, markAllNotificationsRead, error, reload } =
    useWallet();

  const openNotification = async (item: AppNotification) => {
    try {
      if (!item.read) await markNotificationRead(item.id);
    } catch {
      // Reading a notification is not blocked by a failed mark-read call.
    }
    if (item.transactionId) {
      router.push({ pathname: '/receipt/[id]', params: { id: item.transactionId } });
    }
  };

  return (
    <Screen
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.primary} />}
    >
      <AppHeader
        back
        title="Notifications"
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/home'))}
        right={
          unreadCount > 0 ? (
            <Pressable
              onPress={() => markAllNotificationsRead().catch(() => undefined)}
              accessibilityRole="button"
              accessibilityLabel="Mark all notifications as read"
            >
              <Text style={styles.markAll}>Read all</Text>
            </Pressable>
          ) : null
        }
      />

      <TestModeBanner compact />

      {error && notifications.length === 0 ? (
        <View style={styles.errorWrap}>
          <Text style={styles.errorText}>{error}</Text>
          <AppButton title="Try again" onPress={reload} small />
        </View>
      ) : notifications.length === 0 ? (
        <EmptyState
          icon="bell-outline"
          title="No notifications"
          message="Alerts about payments, dues and security will show here."
        />
      ) : (
        <View style={styles.list}>
          {notifications.map((item) => (
            <Pressable
              key={item.id}
              onPress={() => openNotification(item)}
              accessibilityRole="button"
              accessibilityLabel={`${item.read ? '' : 'Unread: '}${item.title}. ${item.body}`}
              style={({ pressed }) => [styles.item, !item.read && styles.itemUnread, pressed && { opacity: 0.85 }]}
            >
              <View style={styles.iconWrap}>
                <Icon name={KIND_ICON[item.kind]} size={19} color={colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <View style={styles.titleRow}>
                  <Text style={styles.title}>{item.title}</Text>
                  {!item.read ? <View style={styles.dot} /> : null}
                </View>
                <Text style={styles.body}>{item.body}</Text>
                <Text style={styles.time}>{formatDateTime(item.createdAt)}</Text>
              </View>
            </Pressable>
          ))}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  markAll: { fontFamily: fonts.bodyBold, fontSize: 12, color: colors.primary },
  list: { gap: spacing.sm },
  item: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.outline,
    backgroundColor: colors.surface,
    padding: spacing.md,
  },
  itemUnread: { borderColor: colors.infoBorder, backgroundColor: colors.surfaceTint },
  iconWrap: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.secondaryContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  title: { fontFamily: fonts.bodyBold, fontSize: 13.5, color: colors.text, flex: 1 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.primary },
  body: { fontFamily: fonts.body, fontSize: 12.5, lineHeight: 18, color: colors.textMuted, marginTop: 2 },
  time: { ...typography.small, fontSize: 11, marginTop: 4 },
  errorWrap: { alignItems: 'center', gap: spacing.md, paddingVertical: spacing.section },
  errorText: { ...typography.body, color: colors.textMuted, textAlign: 'center' },
});
