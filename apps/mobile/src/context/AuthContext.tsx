import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { join, type Surfer } from '@glidr/data';
import { forgetReader } from '../lib/catalogue';
import { endPhotoSession } from '../lib/photoUrls';
import '../lib/disk';
import { supabase } from '../lib/supabase';

export type Auth = { status: 'restoring' | 'unreachable' } | { status: 'guest'; deleted?: boolean } | { status: 'member'; user: Surfer; isNew: boolean };

interface AuthContextValue {
  auth: Auth;
  sessionKey: number;
  user: Surfer | null;
  enter: () => Promise<Auth>;
  sendCode: (email: string) => Promise<void>;
  verifyCode: (email: string, code: string) => Promise<Auth>;
  signOut: (after?: 'deletion') => Promise<void>;
}

const tokenKey = `sb-${new URL(process.env.EXPO_PUBLIC_SUPABASE_URL!).hostname.split('.')[0]}-auth-token`;

const AuthContext = createContext<AuthContextValue | null>(null);

async function identify(): Promise<Auth> {
  try {
    if (!(await supabase.session())) return { status: 'guest' };
    const { surfer, isNew } = await join(supabase);
    return { status: 'member', user: surfer, isNew };
  } catch {
    return { status: 'unreachable' };
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [auth, setAuth] = useState<Auth>({ status: 'restoring' });
  const latest = useRef(0);
  const deleted = useRef(false);
  const identity = useRef<string | null | undefined>(undefined);
  const [sessionKey, setSessionKey] = useState(0);

  const switchReader = useCallback((id: string | null) => {
    if (identity.current === id) return;
    if (identity.current) {
      endPhotoSession();
      setSessionKey((key) => key + 1);
    }
    identity.current = id;
    forgetReader(id === null);
  }, []);

  const enter = useCallback(async (): Promise<Auth> => {
    const attempt = ++latest.current;
    const next = await identify();
    if (attempt === latest.current) {
      if (next.status === 'member' || next.status === 'guest') switchReader(next.status === 'member' ? next.user.id : null);
      setAuth((previous) => next.status === 'unreachable' && previous.status === 'member' && identity.current === previous.user.id ? previous : next);
    }
    return attempt === latest.current ? next : { status: 'unreachable' };
  }, [switchReader]);

  useEffect(() => {
    const stopListening = supabase.onSession((session) => {
      const id = session?.user.id ?? null;
      if (id === identity.current) return;
      switchReader(id);
      if (!session) {
        latest.current++;
        setAuth({ status: 'guest', deleted: deleted.current });
      } else setAuth({ status: 'restoring' });
      deleted.current = false;
    });
    const storage = (event: StorageEvent) => {
      if (event.key === null || (event.key === tokenKey && (!event.oldValue || !event.newValue || JSON.parse(event.oldValue).user?.id !== JSON.parse(event.newValue).user?.id))) window.location.reload();
    };
    const resume = (event: PageTransitionEvent) => { if (event.persisted) window.location.reload(); };
    if (typeof window !== 'undefined') {
      window.addEventListener?.('storage', storage);
      window.addEventListener?.('pageshow', resume);
    }
    void enter();
    return () => {
      latest.current++;
      stopListening();
      if (typeof window !== 'undefined') {
        window.removeEventListener?.('storage', storage);
        window.removeEventListener?.('pageshow', resume);
      }
    };
  }, [enter, switchReader]);

  const value: AuthContextValue = {
    auth, sessionKey,
    user: auth.status === 'member' ? auth.user : null,
    enter,
    sendCode: (email) => supabase.sendCode(email),
    verifyCode: async (email, code) => {
      await supabase.verifyCode(email, code);
      return enter();
    },
    signOut: (after) => {
      deleted.current = after === 'deletion';
      return supabase.signOut();
    },
  };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}
