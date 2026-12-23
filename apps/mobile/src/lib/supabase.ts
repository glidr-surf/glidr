import AsyncStorage from '@react-native-async-storage/async-storage';
import { Client } from '@glidr/data';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

if (!url || !key) throw new Error('Missing EXPO_PUBLIC_SUPABASE_URL or EXPO_PUBLIC_SUPABASE_ANON_KEY');

export const supabase = new Client(url, key, { store: AsyncStorage });
