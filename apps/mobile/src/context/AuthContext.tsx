import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import type { User } from '@glidr/data';
import { getProfile } from '@glidr/data';
import { supabase } from '../lib/supabase';

interface AuthContextValue {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  isAuthModalVisible: boolean;
  showAuthModal: () => void;
  hideAuthModal: () => void;
  sendCode: (email: string) => Promise<void>;
  verifyCode: (email: string, code: string) => Promise<boolean>; // returns needsUsername
  refreshUser: () => Promise<void>;
  signOut: () => Promise<void>;
  requireAuth: (action: () => void) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isAuthModalVisible, setIsAuthModalVisible] = useState(false);
  const pendingAction = useRef<(() => void) | null>(null);
  // Settles once the saved session has been restored, with the user or null.
  const restored = useRef<Promise<User | null>>(Promise.resolve(null));
  // Whoever is signed in now, so a slow profile load can't bring back someone who has left.
  const sessionUserId = useRef<string | null>(null);

  const loadProfile = async (userId: string): Promise<User | null> => {
    sessionUserId.current = userId;
    const profile = await getProfile(supabase, userId);
    if (sessionUserId.current === userId) setUser(profile);
    return profile;
  };

  useEffect(() => {
    let active = true;
    restored.current = supabase.auth.getSession()
      .then(({ data }) => (active && data.session ? loadProfile(data.session.user.id) : null))
      .catch(() => null)
      .finally(() => { if (active) setIsLoading(false); });

    // supabase-js holds its auth lock while this runs, and every query needs that lock: awaiting one
    // here froze all requests as soon as the session refreshed. Load the profile after it returns.
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'INITIAL_SESSION') return; // getSession above restores it
      if (!session) {
        sessionUserId.current = null;
        setUser(null);
        return;
      }
      setTimeout(() => { if (active) loadProfile(session.user.id).catch(() => {}); }, 0);
    });

    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  const showAuthModal = () => setIsAuthModalVisible(true);
  const hideAuthModal = () => setIsAuthModalVisible(false);

  const sendCode = async (email: string) => {
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: { shouldCreateUser: true },
    });
    if (error) throw error;
  };

  const verifyCode = async (email: string, code: string): Promise<boolean> => {
    const { data, error } = await supabase.auth.verifyOtp({ email, token: code, type: 'email' });
    if (error) throw error;
    const profile = data.session ? await loadProfile(data.session.user.id) : null;
    return profile === null; // needsUsername
  };

  const refreshUser = async () => {
    const { data } = await supabase.auth.getSession();
    if (data.session) await loadProfile(data.session.user.id);
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    sessionUserId.current = null;
    setUser(null);
  };

  const requireAuth = (action: () => void) => {
    const gate = (current: User | null) => {
      if (current !== null) {
        action();
      } else {
        pendingAction.current = action;
        setIsAuthModalVisible(true);
      }
    };
    // A tap can land before the saved session is back: don't ask a signed-in user to sign in.
    if (user === null && isLoading) restored.current.then(gate);
    else gate(user);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: user !== null,
        isLoading,
        isAuthModalVisible,
        showAuthModal,
        hideAuthModal,
        sendCode,
        verifyCode,
        refreshUser,
        signOut,
        requireAuth,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
