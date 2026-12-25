import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { join, type Surfer } from '@glidr/data';
import { readDisk, writeDisk } from '../lib/disk';
import { supabase } from '../lib/supabase';

export type Auth = { status: 'restoring' | 'guest' | 'unreachable' } | { status: 'member'; user: Surfer; isNew: boolean };

interface AuthContextValue {
  auth: Auth;
  user: Surfer | null;
  enter: () => Promise<Auth>;
  sendCode: (email: string) => Promise<void>;
  verifyCode: (email: string, code: string) => Promise<Auth>;
  signOut: () => Promise<void>;
}

const ME = 'me';

const AuthContext = createContext<AuthContextValue | null>(null);

async function identify(): Promise<Auth> {
  try {
    if (!(await supabase.session())) {
      writeDisk(ME, undefined);
      return { status: 'guest' };
    }
    const { surfer, isNew } = await join(supabase);
    writeDisk(ME, surfer);
    return { status: 'member', user: surfer, isNew };
  } catch {
    return { status: 'unreachable' };
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [auth, setAuth] = useState<Auth>(() => {
    const me = readDisk<Surfer>(ME);
    return me ? { status: 'member', user: me, isNew: false } : { status: 'restoring' };
  });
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
      writeDisk(ME, undefined);
      latest.current++;
      setAuth({ status: 'guest' });
    });
    void enter();
    return () => { stopListening(); };
  }, [enter]);

  const value: AuthContextValue = {
    auth,
    user: auth.status === 'member' ? auth.user : null,
    enter,
    sendCode: (email) => supabase.sendCode(email),
    verifyCode: async (email, code) => {
      await supabase.verifyCode(email, code);
      return enter();
    },
    signOut: () => supabase.signOut(),
  };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}
