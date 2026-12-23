import { setImmediate as settle } from 'node:timers/promises';
import { afterEach, expect, it, vi } from 'vitest';
import { Client, RequestError, type Session } from '../src/client.ts';
import { pickFrom, randomFrom, SEEDS } from './random.ts';

const HOUR = 3_600_000;

afterEach(() => { vi.useRealTimers(); });

const SESSIONS = process.env.SEED ? SEEDS : Array.from({ length: SEEDS.length * 20 }, (_, i) => SEEDS[0] + i);

it.each(SESSIONS)('session seed %i', async (seed) => {
  vi.useFakeTimers({ toFake: ['Date'], now: 1_800_000_000_000 });
  const random = randomFrom(seed);
  const pick = pickFrom(random);
  const history: string[] = [];
  const story = () => `\nSEED=${seed}\n${history.map((line, n) => `${n + 1}. ${line}`).join('\n')}\n`;

  const disk = new Map<string, string>();
  const waiting: { label: string; deliver: (outcome: 'ok' | 'request lost' | 'reply lost' | 'busy') => void }[] = [];
  const revoked = new Set<string>();
  const expiry = new Map<string, number>();
  let issued = 0;
  let refreshesInFlight = 0;
  const unexpected: unknown[] = [];

  const issue = (user: string) => {
    const refresh_token = `${user}-${++issued}`;
    expiry.set(`Bearer access-${refresh_token}`, Date.now() + HOUR);
    return { access_token: `access-${refresh_token}`, refresh_token, expires_in: HOUR / 1000, user: { id: user } };
  };
  const answer = (path: string, body: { email?: string; refresh_token?: string }, bearer: string | null): Response => {
    if (path.includes('/verify')) return Response.json(issue(body.email!));
    if (path.includes('/token')) {
      const token = body.refresh_token!;
      const user = token.split('-')[0];
      return revoked.has(user) ? Response.json({ error_code: 'refresh_token_not_found' }, { status: 400 }) : Response.json(issue(user));
    }
    if (path.includes('/logout')) return new Response(null, { status: 204 });
    return Response.json([{ servedAs: bearer?.split('-')[1] ?? null }]);
  };

  const client = () => new Client('https://glidr.sim', 'key', {
    store: {
      getItem: async (key) => disk.get(key) ?? null,
      setItem: async (key, value) => { disk.set(key, value); },
      removeItem: async (key) => { disk.delete(key); },
    },
    fetch: (input, init) => new Promise((resolve, reject) => {
      const path = String(input);
      const refresh = path.includes('/token');
      if (refresh) refreshesInFlight++;
      const bearer = new Headers(init?.headers).get('authorization');
      if (bearer && path.includes('/rest/') && expiry.get(bearer)! <= Date.now()) unexpected.push(`Sent an expired token to ${path}`);
      waiting.push({
        label: path.replace('https://glidr.sim', ''),
        deliver: (outcome) => {
          if (refresh) refreshesInFlight--;
          const reply = outcome === 'request lost' || outcome === 'busy'
            ? null
            : answer(path, JSON.parse(String(init?.body ?? '{}')), bearer);
          if (outcome === 'busy') resolve(Response.json({ message: 'slow down' }, { status: 429 }));
          else if (outcome === 'ok') resolve(reply!);
          else reject(new TypeError('fetch failed'));
        },
      });
    }),
  });

  let app = client();
  const savedSurfer = () => [...disk.values()].map((value) => (JSON.parse(value) as Session).user.id)[0] ?? null;
  let heard: string | null;
  const listen = () => { heard = savedSurfer(); app.onSession((session) => { heard = session?.user.id ?? null; }); };
  listen();
  let signedInAs: string | null = null;
  const background = (work: Promise<unknown>) =>
    void work.catch((error) => { if (!(error instanceof TypeError || (error instanceof RequestError && error.status === 429))) unexpected.push(error); });

  const deliver = (outcome: Parameters<(typeof waiting)[number]['deliver']>[0]) => {
    const [next] = waiting.splice(Math.floor(random() * waiting.length), 1);
    history.push(`${next.label} ${outcome}`);
    next.deliver(outcome);
  };
  const drain = async () => { do { while (waiting.length) deliver('ok'); await settle(); } while (waiting.length); };

  for (let i = 0; i < 40; i++) {
    const action = pick(['read', 'read', 'deliver', 'deliver', 'deliver', 'later', 'sign in', 'sign out', 'revoke', 'relaunch'] as const);
    if (action === 'deliver') {
      if (waiting.length) deliver(pick(['ok', 'ok', 'ok', 'request lost', 'reply lost', 'busy']));
    } else {
      history.push(action);
      if (action === 'read') background(app.select('boards', {}));
      if (action === 'later') vi.setSystemTime(Date.now() + pick([HOUR / 2, HOUR, 5 * HOUR]));
      if (action === 'revoke' && signedInAs) { await drain(); revoked.add(signedInAs); }
      if (action === 'sign in') {
        await drain();
        const user = `surfer${i}`;
        const verified = app.verifyCode(user, '123456');
        await drain();
        await verified;
        signedInAs = user;
      }
      if (action === 'sign out') {
        background(app.signOut());
        signedInAs = null;
      }
      if (action === 'relaunch') {
        await drain();
        app = client();
        listen();
      }
    }
    await settle();
    expect(refreshesInFlight, `Two refreshes at once:${story()}`).toBeLessThanOrEqual(1);
    if (signedInAs === null) expect(disk.size, `Signed out, but the session came back:${story()}`).toBe(0);
  }

  await drain();
  const reading = app.select<{ servedAs: string | null }>('boards', {});
  await drain();
  const [{ servedAs }] = await reading;
  const expected = signedInAs && !revoked.has(signedInAs) ? signedInAs : null;
  if (expected || !signedInAs) expect(servedAs, `Served as the wrong surfer:${story()}`).toBe(expected);
  const live = (await app.session())?.user.id ?? null;
  expect(savedSurfer(), `Saved session differs from the live one:${story()}`).toBe(live);
  expect(heard!, `The app was told the wrong thing:${story()}`).toBe(live);
  expect(unexpected, story()).toEqual([]);
});
