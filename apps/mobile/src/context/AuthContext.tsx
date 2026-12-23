import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Alert } from 'react-native';
import { router } from 'expo-router';
import { getProfile, type User } from '@glidr/data';
import { supabase } from '../lib/supabase';

type Auth =
  | { status: 'restoring' }
  | { status: 'guest' }
  | { status: 'unnamed' }
  | { status: 'unreachable' }
  | { status: 'member'; user: User };

interface AuthContextValue {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  isAuthModalVisible: boolean;
  showAuthModal: () => void;
  hideAuthModal: () => void;
  sendCode: (email: string) => Promise<void>;
  verifyCode: (email: string, code: string) => Promise<{ needsUsername: boolean }>;
  refreshUser: () => Promise<void>;
  signOut: () => Promise<void>;
  requireAuth: (action: () => void) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

async function identify(): Promise<Auth> {
  try {
    const session = await supabase.session();
    if (!session) return { status: 'guest' };
    const user = await getProfile(supabase, session.user.id);
    return user ? { status: 'member', user } : { status: 'unnamed' };
  } catch {
    return { status: 'unreachable' };
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [auth, setAuth] = useState<Auth>({ status: 'restoring' });
  const [isAuthModalVisible, setIsAuthModalVisible] = useState(false);
  const latest = useRef(0);

  const enter = useCallback(async (): Promise<Auth> => {
    const attempt = ++latest.current;
    const next = await identify();
    if (attempt === latest.current) {
      setAuth((previous) => (next.status === 'unreachable' && previous.status === 'member' ? previous : next));
    }
    return next;
  }, []);

  useEffect(() => {
    const stopListening = supabase.onSession((session) => {
      if (session) return;
      latest.current++;
      setAuth({ status: 'guest' });
    });
    void enter();
    return () => { stopListening(); };
  }, [enter]);

  const showAuthModal = () => setIsAuthModalVisible(true);

  const requireAuth = (action: () => void) => {
    const proceed = (current: Auth) => {
      if (current.status === 'member') action();
      else if (current.status === 'unnamed') router.push('/username-picker');
      else if (current.status === 'guest') showAuthModal();
      else Alert.alert("Can't reach Glidr", 'Check your connection and try again.');
    };
    if (auth.status === 'restoring' || auth.status === 'unreachable') void enter().then(proceed);
    else proceed(auth);
  };

  return (
    <AuthContext.Provider
      value={{
        user: auth.status === 'member' ? auth.user : null,
        isAuthenticated: auth.status === 'member',
        isLoading: auth.status === 'restoring',
        isAuthModalVisible,
        showAuthModal,
        hideAuthModal: () => setIsAuthModalVisible(false),
        sendCode: (email) => supabase.sendCode(email),
        verifyCode: async (email, code) => {
          await supabase.verifyCode(email, code);
          return { needsUsername: (await enter()).status === 'unnamed' };
        },
        refreshUser: async () => { await enter(); },
        signOut: () => supabase.signOut(),
        requireAuth,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}
