import { spawn } from 'node:child_process';
import { createHmac, randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { readdirSync, readFileSync } from 'node:fs';
import { createServer, type AddressInfo } from 'node:net';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { PGlite } from '@electric-sql/pglite';
import { PGLiteSocketServer } from '@electric-sql/pglite-socket';
import { createClient, type SupabaseClient } from '../src/client';
import { postgrestBinary } from './postgrest';

const SECRET = 'simulated-surf-simulated-surf-simulated';
const ORIGIN = 'http://glidr.sim';
const MIGRATIONS = path.join(__dirname, '../supabase/migrations');

export type Fault = 'request lost' | 'reply lost';

function jwt(claims: Record<string, unknown>): string {
  const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const body = `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode({ ...claims, exp: 4102444800 })}`;
  return `${body}.${createHmac('sha256', SECRET).update(body).digest('base64url')}`;
}

async function freePort(): Promise<number> {
  const probe = createServer().listen(0, '127.0.0.1');
  await once(probe, 'listening');
  const { port } = probe.address() as AddressInfo;
  probe.close();
  return port;
}

export class World {
  readonly files = new Map<string, string>();
  readonly anon: SupabaseClient;
  private fault: { kind: Fault; writesUntil: number } | null = null;

  private constructor(
    private readonly db: PGlite,
    private readonly api: string,
    readonly stop: () => Promise<void>,
  ) {
    this.anon = this.client();
  }

  static async start(): Promise<World> {
    const db = await PGlite.create();
    await db.exec(readFileSync(path.join(__dirname, 'platform.sql'), 'utf8'));
    for (const file of readdirSync(MIGRATIONS).sort()) {
      await db.exec(readFileSync(path.join(MIGRATIONS, file), 'utf8'));
    }

    const [dbPort, apiPort] = [await freePort(), await freePort()];
    const socket = new PGLiteSocketServer({ db, port: dbPort, host: '127.0.0.1', maxConnections: 4 });
    await socket.start();
    const postgrest = spawn(await postgrestBinary(), {
      stdio: ['ignore', 'ignore', 'pipe'],
      env: {
        PGRST_DB_URI: `postgres://postgres:postgres@127.0.0.1:${dbPort}/postgres?sslmode=disable`,
        PGRST_DB_SCHEMAS: 'public',
        PGRST_DB_ANON_ROLE: 'anon',
        PGRST_DB_POOL: '1',
        PGRST_DB_CHANNEL_ENABLED: 'false',
        PGRST_DB_PREPARED_STATEMENTS: 'false',
        PGRST_JWT_SECRET: SECRET,
        PGRST_SERVER_HOST: '127.0.0.1',
        PGRST_SERVER_PORT: String(apiPort),
      },
    });
    let log = '';
    postgrest.stderr.on('data', (chunk) => (log += chunk));

    const api = `http://127.0.0.1:${apiPort}`;
    const deadline = Date.now() + 20_000;
    while (!(await fetch(`${api}/boards?limit=1`).then((r) => r.ok, () => false))) {
      if (Date.now() > deadline || postgrest.exitCode !== null) throw new Error(`PostgREST did not start:\n${log}`);
      await sleep(50);
    }

    return new World(db, api, async () => {
      postgrest.kill();
      await once(postgrest, 'exit');
      await socket.stop();
      await db.close();
    });
  }

  async reset(): Promise<void> {
    this.files.clear();
    this.fault = null;
    await this.db.exec('truncate auth.users, public.profiles, public.shapers, public.boards, public.images cascade');
  }

  async login(): Promise<{ id: string; client: SupabaseClient }> {
    const id = randomUUID();
    await this.db.query('insert into auth.users (id) values ($1)', [id]);
    const client = this.client();
    const access_token = jwt({ role: 'authenticated', sub: id });
    const { error } = await client.auth.setSession({ access_token, refresh_token: 'unused' });
    if (error) throw error;
    return { id, client };
  }

  async withFault<T>(fault: { kind: Fault; writesUntil: number } | null, run: () => Promise<T>): Promise<T> {
    this.fault = fault;
    try {
      return await run();
    } finally {
      this.fault = null;
    }
  }

  private client(): SupabaseClient {
    return createClient(ORIGIN, jwt({ role: 'anon' }), {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { fetch: (input, init) => this.network(new Request(input, init)) },
    });
  }

  private async network(request: Request): Promise<Response> {
    const writes = request.method !== 'GET' && request.method !== 'HEAD';
    const fault = writes && this.fault && this.fault.writesUntil-- === 0 ? this.fault.kind : null;
    if (fault === 'request lost') throw new TypeError('fetch failed');
    const response = await this.route(request);
    if (fault === 'reply lost') throw new TypeError('fetch failed');
    return response;
  }

  private async route(request: Request): Promise<Response> {
    const { pathname, search } = new URL(request.url);
    if (pathname.startsWith('/rest/v1/')) {
      return fetch(`${this.api}${pathname.slice('/rest/v1'.length)}${search}`, {
        method: request.method,
        headers: request.headers,
        body: request.body ? await request.text() : undefined,
      });
    }
    if (pathname === '/auth/v1/user') {
      const token = request.headers.get('authorization')!.split('.')[1];
      return Response.json({ id: JSON.parse(Buffer.from(token, 'base64url').toString()).sub });
    }
    const bucket = '/storage/v1/object/images';
    if (pathname === '/storage/v1/object/list/images') {
      const { prefix } = await request.json();
      const names = [...this.files.keys()].filter((name) => name.startsWith(`${prefix}/`));
      return Response.json(names.map((name) => ({ name: name.slice(prefix.length + 1) })));
    }
    if (pathname === bucket && request.method === 'DELETE') {
      const { prefixes } = await request.json();
      for (const name of prefixes) this.files.delete(name);
      return Response.json([]);
    }
    if (pathname.startsWith(`${bucket}/`) && request.method === 'POST') {
      const name = pathname.slice(bucket.length + 1);
      this.files.set(name, await request.text());
      return Response.json({ Id: name, Key: `images/${name}` });
    }
    throw new Error(`Simulation has no route for ${request.method} ${pathname}`);
  }
}
