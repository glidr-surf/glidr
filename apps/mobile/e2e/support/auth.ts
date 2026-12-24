import { screen, type userEvent } from '@testing-library/react-native';
import { admin } from './db';
import { supabase } from '../../src/lib/supabase';

export interface TestUser {
  userId: string;
  email: string;
  username: string;
}

let n = 0;

export const newEmail = (): string => `e2e-${Date.now()}-${n++}@example.com`;

export async function createTestUser(): Promise<TestUser> {
  const email = newEmail();
  const response = await admin.request('/auth/v1/admin/users', {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email }),
  });
  const { id: userId } = await response.json();
  const username = `E2E_${userId.slice(0, 6)}`;
  await admin.upsert('profiles', { id: userId, username }, { onConflict: 'id' });
  return { userId, email, username };
}

export async function signInSingleton(user: TestUser): Promise<void> {
  await supabase.verifyCode(user.email, process.env.TEST_OTP!);
}

export async function signInOnScreen(user: ReturnType<typeof userEvent.setup>, email: string): Promise<void> {
  await user.type(await screen.findByTestId('email'), email);
  await user.press(screen.getByTestId('send-code'));
  await user.type(await screen.findByTestId('code'), process.env.TEST_OTP!);
}

export async function userExists(userId: string): Promise<boolean> {
  return admin.request(`/auth/v1/admin/users/${userId}`, { method: 'GET' }).then(() => true, () => false);
}

export async function cleanupUser({ userId }: { userId: string }): Promise<void> {
  await supabase.signOut();
  for (const [table, column] of [['images', 'uploaded_by'], ['opinion_votes', 'user_id'], ['opinions', 'user_id'], ['follows', 'follower_id'], ['profiles', 'id']]) {
    await admin.delete(table, { [column]: `eq.${userId}` });
  }
}
