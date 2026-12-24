import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { createProfile, getProfile, RequestError, type User } from '@glidr/data';
import { supabase } from '../lib/supabase';
import { callsign } from '../lib/words';

const NAME_TAKEN = '23505';
const NAME_ATTEMPTS = 5;

export type Auth = { status: 'restoring' | 'guest' | 'unreachable' } | { status: 'member'; user: User; isNew: boolean };

interface AuthContextValue {
  auth: Auth;
  user: User | null;
  enter: () => Promise<Auth>;
  sendCode: (email: string) => Promise<void>;
  verifyCode: (email: string, code: string) => Promise<Auth>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

async function join(id: string): Promise<void> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await createProfile(supabase, { id, username: callsign() });
    } catch (error) {
      if (!(error instanceof RequestError && error.code === NAME_TAKEN) || attempt === NAME_ATTEMPTS) throw error;
    }
  }
}

async function identify(): Promise<Auth> {
  try {
    const session = await supabase.session();
    if (!session) return { status: 'guest' };
    const { id } = session.user;
    const user = await getProfile(supabase, id);
    if (user) return { status: 'member', user, isNew: false };
    await join(id);
    return { status: 'member', user: (await getProfile(supabase, id))!, isNew: true };
  } catch {
    return { status: 'unreachable' };
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [auth, setAuth] = useState<Auth>({ status: 'restoring' });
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
