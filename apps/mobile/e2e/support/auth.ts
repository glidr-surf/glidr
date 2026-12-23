import { admin } from './db';
import { supabase } from '../../src/lib/supabase';

export interface TestUser {
  userId: string;
  email: string;
  username: string;
}

let n = 0;

export async function createTestUser(): Promise<TestUser> {
  const email = `e2e-${Date.now()}-${n++}@example.com`;
  const response = await admin.request('/auth/v1/admin/users', {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email }),
  });
  const { id: userId } = await response.json();
  const username = `E2E_${userId.slice(0, 6)}`;
  await admin.insert('profiles', { id: userId, username }, 'id');
  return { userId, email, username };
}

export async function signInSingleton(user: TestUser): Promise<void> {
  await supabase.verifyCode(user.email, process.env.TEST_OTP!);
}

export async function userExists(userId: string): Promise<boolean> {
  return admin.request(`/auth/v1/admin/users/${userId}`, { method: 'GET' }).then(() => true, () => false);
}

export async function cleanupUser(user: TestUser): Promise<void> {
  await supabase.signOut();
  await admin.delete('opinion_votes', { user_id: `eq.${user.userId}` });
  await admin.delete('opinions', { user_id: `eq.${user.userId}` });
  await admin.delete('profiles', { id: `eq.${user.userId}` });
}
