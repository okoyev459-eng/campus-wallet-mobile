import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, fonts, radius, spacing } from '@/constants/theme';
import type { Transaction } from '@/types/api';
import { formatDateTime, formatSignedKobo } from '@/utils/format';
import { Icon, type IconName } from './ui/Icon';

export function transactionIcon(tx: Transaction): IconName {
  switch (tx.type) {
    case 'transfer':
      return tx.direction === 'in' ? 'arrow-bottom-left' : 'arrow-top-right';
    case 'qr_receive':
      return 'qrcode';
    case 'qr_send':
      return 'qrcode-scan';
    case 'vault_move':
      return 'wallet-outline';
    case 'deposit':
      return 'plus-circle-outline';
    case 'airtime':
      return 'cellphone';
    case 'data':
      return 'wifi';
    case 'electricity':
      return 'lightning-bolt';
    case 'tv':
      return 'television';
    case 'internet':
      return 'access-point';
    case 'collection':
      return 'school-outline';
    default:
      return 'swap-horizontal';
  }
}

export function transactionStatusLabel(tx: Transaction): string {
  if (tx.statusNote) return tx.statusNote;
  if (tx.status === 'completed') return 'Completed';
  if (tx.status === 'pending') return 'Pending';
  return 'Failed';
}

type TransactionRowProps = {
  tx: Transaction;
  onPress?: () => void;
  showStatus?: boolean;
};

export function TransactionRow({ tx, onPress, showStatus = true }: TransactionRowProps) {
  const isIn = tx.direction === 'in';
  const statusNote = transactionStatusLabel(tx);
  const statusColor =
    tx.status === 'pending'
      ? colors.warning
      : tx.status === 'failed'
        ? colors.error
        : colors.onSuccessContainer;

  const body = (
    <>
      <View style={[styles.iconWrap, !isIn && styles.iconWrapOut]}>
        <Icon name={transactionIcon(tx)} size={19} color={isIn ? colors.onSuccessContainer : colors.primary} />
      </View>
      <View style={styles.middle}>
        <Text style={styles.title} numberOfLines={1}>
          {tx.title}
        </Text>
        <Text style={styles.date}>{formatDateTime(tx.createdAt)}</Text>
      </View>
      <View style={styles.right}>
        <Text style={[styles.amount, { color: isIn ? colors.onSuccessContainer : colors.text }]}>
          {formatSignedKobo(tx.amountKobo, tx.direction)}
        </Text>
        {showStatus ? (
          <Text style={[styles.status, { color: statusColor }]} numberOfLines={1}>
            {statusNote}
          </Text>
        ) : null}
      </View>
    </>
  );

  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`${tx.title}, ${formatSignedKobo(tx.amountKobo, tx.direction)}, ${statusNote}`}
        style={({ pressed }) => [styles.row, pressed && styles.pressed]}
      >
        {body}
      </Pressable>
    );
  }
  return <View style={styles.row}>{body}</View>;
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    backgroundColor: colors.surface,
    minHeight: 66,
  },
  pressed: { backgroundColor: colors.surfaceLow },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: radius.full,
    backgroundColor: colors.secondaryContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconWrapOut: { backgroundColor: colors.secondaryContainer },
  middle: { flex: 1, gap: 2 },
  title: { fontFamily: fonts.bodySemiBold, fontSize: 14, lineHeight: 19, color: colors.text },
  date: { fontFamily: fonts.body, fontSize: 11.5, lineHeight: 15, color: colors.textMuted },
  right: { alignItems: 'flex-end', gap: 2, maxWidth: 132 },
  amount: { fontFamily: fonts.bodyBold, fontSize: 13.5, lineHeight: 18, fontVariant: ['tabular-nums'] },
  status: { fontFamily: fonts.bodySemiBold, fontSize: 10.5, lineHeight: 14 },
});
