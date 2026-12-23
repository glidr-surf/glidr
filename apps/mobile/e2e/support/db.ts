import { Client } from '@glidr/data';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL!;

export const admin = new Client(url, process.env.TEST_SUPABASE_SERVICE_ROLE_KEY!);
export const visitor = new Client(url, process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY!);
