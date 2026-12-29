import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useContext, useEffect, useLayoutEffect, useState, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';
import { dark, light } from '../theme';

const KEY = 'glidr/appearance';
type Choice = 'system' | 'light' | 'dark';
const AppearanceContext = createContext<{ choice: Choice; choose: (value: Choice) => void } | null>(null);

export function AppearanceProvider({ children }: { children: ReactNode }) {
  const [choice, setChoice] = useState<Choice | null>(null);
  const system = useColorScheme();
  const scheme = choice === 'system' ? system ?? 'light' : choice;

  useEffect(() => {
    const restore = (value: string | null) => setChoice(value === 'light' || value === 'dark' ? value : 'system');
    void AsyncStorage.getItem(KEY).then(restore, () => restore(null));
    if (typeof document === 'undefined' || !document.documentElement) return;
    const sync = (event: StorageEvent) => {
      if (event.key === KEY || event.key === null) restore(event.newValue);
    };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);

  useLayoutEffect(() => {
    if (!scheme || typeof document === 'undefined' || !document.documentElement) return;
    document.documentElement.dataset.theme = scheme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', scheme === 'dark' ? dark.paper : light.paper);
  }, [scheme]);

  function choose(value: Choice) {
    setChoice(value);
    void AsyncStorage.setItem(KEY, value).catch(() => undefined);
  }

  if (!choice) return null;
  return <AppearanceContext.Provider value={{ choice, choose }}>{children}</AppearanceContext.Provider>;
}

export const useAppearance = () => useContext(AppearanceContext)!;
