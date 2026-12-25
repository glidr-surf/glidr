import AsyncStorage from '@react-native-async-storage/async-storage';
import { Client } from '@glidr/data';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

if (!url || !key) throw new Error('Missing EXPO_PUBLIC_SUPABASE_URL or EXPO_PUBLIC_SUPABASE_ANON_KEY');

const { glidrEarly: early = {} } = globalThis as { glidrEarly?: Partial<Record<string, Promise<Response>>> };

const send: typeof fetch = (input, init) => {
  const address = String(input);
  const { [address]: started } = early;
  delete early[address];
  return started?.catch(() => fetch(input, init)) ?? fetch(input, init);
};

export const supabase = new Client(url, key, { store: AsyncStorage, fetch: send });
