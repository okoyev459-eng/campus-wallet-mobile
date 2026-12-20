import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { services } from '@/services';
import type { AppNotification, Transaction, Wallet } from '@/types/api';
import { getErrorMessage } from '@/utils/errors';
import { useAuth } from '@/features/auth/AuthProvider';

type WalletContextValue = {
  wallet: Wallet | null;
  transactions: Transaction[];
  notifications: AppNotification[];
  unreadCount: number;
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  reload: () => Promise<void>;
  refresh: () => Promise<void>;
  getTransaction: (id: string) => Promise<Transaction>;
  markNotificationRead: (id: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
};

const WalletContext = createContext<WalletContextValue | null>(null);

/**
 * Holds wallet data that comes from the service layer (mock or real API).
 * Screens read balances and transactions here. Balances only change after a
 * service call succeeds, because the backend stays the source of truth.
 */
export function WalletProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth();
  const isSignedIn = Boolean(session);
  const [wallet, setWallet] = useState<Wallet | null>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const load = useCallback(async () => {
    if (!isSignedIn) return;
    try {
      const [nextWallet, nextTransactions, nextNotifications] = await Promise.all([
        services.wallet.getWallet(),
        services.wallet.getTransactions(),
        services.profile.getNotifications(),
      ]);
      if (!mounted.current) return;
      setWallet(nextWallet);
      setTransactions(nextTransactions);
      setNotifications(nextNotifications);
      setError(null);
    } catch (e) {
      if (mounted.current) setError(getErrorMessage(e, 'Could not load wallet data.'));
    }
  }, [isSignedIn]);

  // First load after sign-in. State is stored only inside promise callbacks.
  useEffect(() => {
    if (!isSignedIn) return;
    let active = true;
    Promise.all([
      services.wallet.getWallet(),
      services.wallet.getTransactions(),
      services.profile.getNotifications(),
    ])
      .then(([nextWallet, nextTransactions, nextNotifications]) => {
        if (!active || !mounted.current) return;
        setWallet(nextWallet);
        setTransactions(nextTransactions);
        setNotifications(nextNotifications);
        setError(null);
      })
      .catch((e) => {
        if (active && mounted.current) setError(getErrorMessage(e, 'Could not load wallet data.'));
      });
    return () => {
      active = false;
    };
  }, [isSignedIn]);

  const reload = useCallback(async () => {
    await load();
  }, [load]);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    if (mounted.current) setRefreshing(false);
  }, [load]);

  const getTransaction = useCallback(async (id: string): Promise<Transaction> => {
    const fetched = await services.wallet.getTransaction(id);
    if (mounted.current) {
      setTransactions((prev) => {
        const exists = prev.some((t) => t.id === fetched.id);
        return exists ? prev.map((t) => (t.id === fetched.id ? fetched : t)) : [fetched, ...prev];
      });
    }
    return fetched;
  }, []);

  const markNotificationRead = useCallback(async (id: string) => {
    await services.profile.markNotificationRead(id);
    if (mounted.current) {
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
    }
  }, []);

  const markAllNotificationsRead = useCallback(async () => {
    await services.profile.markAllNotificationsRead();
    if (mounted.current) {
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    }
  }, []);

  // Derived loading flag: true until the first wallet snapshot arrives.
  const loading = isSignedIn && wallet === null && error === null;

  const value = useMemo<WalletContextValue>(
    () => ({
      wallet: isSignedIn ? wallet : null,
      transactions: isSignedIn ? transactions : [],
      notifications: isSignedIn ? notifications : [],
      unreadCount: isSignedIn ? notifications.filter((n) => !n.read).length : 0,
      loading,
      refreshing,
      error: isSignedIn ? error : null,
      reload,
      refresh,
      getTransaction,
      markNotificationRead,
      markAllNotificationsRead,
    }),
    [
      isSignedIn,
      wallet,
      transactions,
      notifications,
      loading,
      refreshing,
      error,
      reload,
      refresh,
      getTransaction,
      markNotificationRead,
      markAllNotificationsRead,
    ],
  );

  return <WalletContext.Provider value={value}>{children}</WalletContext.Provider>;
}

export function useWallet(): WalletContextValue {
  const ctx = useContext(WalletContext);
  if (!ctx) throw new Error('useWallet must be used inside WalletProvider');
  return ctx;
}
