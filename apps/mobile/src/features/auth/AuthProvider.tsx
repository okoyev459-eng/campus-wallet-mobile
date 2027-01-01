import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { setAuthToken } from '@/api/client';
import { services } from '@/services';
import type { AuthSession, User } from '@/types/api';
import { getStoredItem, removeStoredItem, setStoredItem } from '@/utils/storage';

const SESSION_KEY = 'campus-wallet.session.v1';

type AuthContextValue = {
  session: AuthSession | null;
  user: User | null;
  /** True while the saved session is read from storage. */
  isHydrating: boolean;
  signIn: (session: AuthSession) => Promise<void>;
  signOut: () => Promise<void>;
  updateUser: (user: User) => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [isHydrating, setIsHydrating] = useState(true);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const stored = await getStoredItem(SESSION_KEY);
        if (stored) {
          const parsed = JSON.parse(stored) as AuthSession;
          if (parsed?.accessToken && parsed?.user) {
            setAuthToken(parsed.accessToken);
            if (active) setSession(parsed);
          }
        }
      } catch {
        // A corrupt session is ignored. The user signs in again.
      } finally {
        if (active) setIsHydrating(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const signIn = useCallback(async (next: AuthSession) => {
    setAuthToken(next.accessToken);
    setSession(next);
    await setStoredItem(SESSION_KEY, JSON.stringify(next));
  }, []);

  const signOut = useCallback(async () => {
    try {
      await services.auth.logout();
    } catch {
      // Signing out locally must work even when the backend is not reachable.
    }
    setAuthToken(null);
    setSession(null);
    await removeStoredItem(SESSION_KEY);
  }, []);

  const updateUser = useCallback((user: User) => {
    setSession((prev) => {
      if (!prev) return prev;
      const next = { ...prev, user };
      setStoredItem(SESSION_KEY, JSON.stringify(next)).catch(() => undefined);
      return next;
    });
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      user: session?.user ?? null,
      isHydrating,
      signIn,
      signOut,
      updateUser,
    }),
    [session, isHydrating, signIn, signOut, updateUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
