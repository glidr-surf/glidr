import { randomUUID } from 'node:crypto';
import { it } from 'vitest';
import { Client } from '../src/index.ts';
import { rehearseAccount } from './account-journey.ts';

const { STAGING_URL, STAGING_KEY, STAGING_SERVICE_KEY } = process.env as Record<string, string>;
const admin = new Client(STAGING_URL, STAGING_SERVICE_KEY);

async function signIn(): Promise<{ id: string; client: Client }> {
  const email = `rehearsal-${randomUUID()}@example.com`;
  const post = async (path: string, body: object) =>
    (await admin.request(`/auth/v1/admin/${path}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })).json();
  await post('users', { email, email_confirm: true });
  const { email_otp } = await post('generate_link', { type: 'magiclink', email });
  const client = new Client(STAGING_URL, STAGING_KEY);
  return { id: (await client.verifyCode(email, email_otp)).user.id, client };
}

it('takes a surfer and a stranger through listing review, privacy, moderation, export and deletion', { timeout: 300_000 }, () =>
  rehearseAccount(signIn, new Client(STAGING_URL, STAGING_KEY), admin));
