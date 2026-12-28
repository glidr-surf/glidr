import { spawn } from 'node:child_process';
import { createHmac } from 'node:crypto';
import { once } from 'node:events';
import { readdirSync, readFileSync } from 'node:fs';
import { createServer as createHttpServer } from 'node:http';
import { createServer, type AddressInfo } from 'node:net';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { fuzzystrmatch } from '@electric-sql/pglite/contrib/fuzzystrmatch';
import { PGLiteSocketServer } from '@electric-sql/pglite-socket';
import { postgrestBinary } from './postgrest.ts';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SUPABASE = path.join(HERE, '../supabase');
const SECRET = 'simulated-surf-simulated-surf-simulated';
const SEEDED_PHOTOS = 'https://rkndwincilhkdryqanyr.supabase.co/storage/v1/object/public/images';
export const OTP = '123456';

function jwt(claims: Record<string, unknown>): string {
  const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const body = `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode({ ...claims, exp: 4102444800 })}`;
  return `${body}.${createHmac('sha256', SECRET).update(body).digest('base64url')}`;
}
export const ANON_KEY = jwt({ role: 'anon' });
export const SERVICE_KEY = jwt({ role: 'service_role' });

export function sessionFor(user: { id: string; email?: string }) {
  return {
    access_token: jwt({ role: 'authenticated', sub: user.id }),
    refresh_token: user.id,
    token_type: 'bearer',
    expires_in: 3600,
    expires_at: Math.floor(Date.now() / 1000) + 3600,
    user,
  };
}

async function freePort(): Promise<number> {
  const probe = createServer().listen(0, '127.0.0.1');
  await once(probe, 'listening');
  const { port } = probe.address() as AddressInfo;
  probe.close();
  return port;
}

export class Platform {
  private readonly files = new Map<string, { body: ArrayBuffer; type: string }>();

  private readonly db: PGlite;
  private readonly api: string;
  readonly stop: () => Promise<void>;

  private constructor(db: PGlite, api: string, stop: () => Promise<void>) {
    this.db = db;
    this.api = api;
    this.stop = stop;
  }

  static async start(options: { seed?: boolean } = {}): Promise<Platform> {
    const db = await PGlite.create({ extensions: { fuzzystrmatch } });
    await db.exec(readFileSync(path.join(HERE, 'platform.sql'), 'utf8'));
    for (const file of readdirSync(path.join(SUPABASE, 'migrations')).sort()) {
      await db.exec(readFileSync(path.join(SUPABASE, 'migrations', file), 'utf8'));
    }
    if (options.seed) await db.exec(readFileSync(path.join(SUPABASE, 'seed.sql'), 'utf8'));

    const [dbPort, apiPort] = [await freePort(), await freePort()];
    const socket = new PGLiteSocketServer({ db, port: dbPort, host: '127.0.0.1', maxConnections: 4 });
    await socket.start();
    const postgrest = spawn(await postgrestBinary(), {
      stdio: ['ignore', 'ignore', 'pipe'],
      env: {
        PGRST_DB_URI: `postgres://postgres:postgres@127.0.0.1:${dbPort}/postgres?sslmode=disable`,
        PGRST_DB_SCHEMAS: 'public,storage,auth',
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
    const kill = () => postgrest.kill('SIGKILL');
    process.once('exit', kill);

    const api = `http://127.0.0.1:${apiPort}`;
    const deadline = Date.now() + 20_000;
    while (!(await fetch(`${api}/boards?limit=1`).then((r) => r.ok, () => false))) {
      if (Date.now() > deadline || postgrest.exitCode !== null) throw new Error(`PostgREST did not start:\n${log}`);
      await sleep(50);
    }

    return new Platform(db, api, async () => {
      process.off('exit', kill);
      kill();
      await once(postgrest, 'exit');
      await socket.stop();
      await db.close();
    });
  }

  async reset(): Promise<void> {
    this.files.clear();
    await this.db.exec('truncate auth.users, storage.objects, public.profiles, public.shapers, public.boards, public.images cascade; select public.build_shelf()');
  }

  async handle(request: Request): Promise<Response> {
    const { pathname, search } = new URL(request.url);
    if (pathname.startsWith('/rest/v1/')) {
      return fetch(`${this.api}${pathname.slice('/rest/v1'.length)}${search}`, {
        method: request.method,
        headers: request.headers,
        body: request.body ? await request.text() : undefined,
      });
    }
    if (pathname.startsWith('/auth/v1/')) return this.auth(request, pathname.slice('/auth/v1'.length));
    if (pathname.startsWith('/storage/v1/object/')) return this.storage(request, pathname.slice('/storage/v1/object/'.length));
    return Response.json({ message: `No route for ${request.method} ${pathname}` }, { status: 404 });
  }

  private async table<T>(schema: 'auth' | 'storage', query: string, authorization: string, init: { method?: string; body?: unknown; prefer?: string } = {}) {
    const response = await fetch(`${this.api}/${query}`, {
      method: init.method ?? 'GET',
      headers: {
        authorization,
        'accept-profile': schema,
        'content-profile': schema,
        'content-type': 'application/json',
        prefer: `return=representation${init.prefer ? `,${init.prefer}` : ''}`,
      },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
    });
    return { ok: response.ok, status: response.status, rows: (await response.json()) as T[] };
  }

  private async auth(request: Request, route: string): Promise<Response> {
    const admin = `Bearer ${SERVICE_KEY}`;
    const body = request.body ? await request.json() : {};
    const users = (query: string, init = {}) =>
      this.table<{ id: string; email: string; password: string }>('auth', `users${query}`, admin, init);
    const reject = (message: string, status = 400) => Response.json({ code: status, message, error_code: message }, { status });
    const bearer = request.headers.get('authorization') ?? '';
    const subject = bearer.split('.')[1] && JSON.parse(Buffer.from(bearer.split('.')[1], 'base64url').toString()).sub;

    if (route.startsWith('/admin/users')) {
      if (bearer !== admin) return reject('not_admin', 403);
      const id = route.split('/')[3];
      const { rows } = request.method === 'POST'
        ? await users('', { method: 'POST', body: { email: body.email, password: body.password } })
        : await users(`?id=eq.${id}`, { method: request.method });
      return rows[0] ? Response.json({ id: rows[0].id, email: rows[0].email }) : reject('user_not_found', 404);
    }
    if (route === '/otp') {
      await users('?on_conflict=email', { method: 'POST', body: { email: body.email }, prefer: 'resolution=ignore-duplicates' });
      return Response.json({});
    }
    if (route === '/verify' || route === '/token') {
      const grant = new URL(request.url).searchParams.get('grant_type');
      if (route === '/verify' && body.token !== OTP) return reject('otp_expired', 403);
      const { rows } = await users(grant === 'refresh_token' ? `?id=eq.${body.refresh_token}` : `?email=eq.${encodeURIComponent(body.email)}`);
      if (!rows[0] || (grant === 'password' && rows[0].password !== body.password)) return reject('invalid_credentials');
      return Response.json(sessionFor({ id: rows[0].id, email: rows[0].email }));
    }
    if (route === '/logout') return new Response(null, { status: 204 });
    if (route === '/user') {
      const { rows } = await users(`?id=eq.${subject}`);
      return rows[0] ? Response.json({ id: rows[0].id, email: rows[0].email }) : reject('user_not_found', 403);
    }
    return reject(`no_route_${route}`, 404);
  }

  private async storage(request: Request, route: string): Promise<Response> {
    const authorization = request.headers.get('authorization') ?? `Bearer ${ANON_KEY}`;
    const objects = (query: string, init = {}) => this.table<{ name: string }>('storage', `objects${query}`, authorization, init);
    const refuse = (status = 400) =>
      Response.json({ statusCode: '403', error: 'Unauthorized', message: 'new row violates row-level security policy' }, { status });

    if (route.startsWith('public/images/')) {
      const name = route.slice('public/images/'.length);
      const file = this.files.get(`images/${name}`);
      return file ? new Response(file.body, { headers: { 'content-type': file.type } }) : Response.redirect(`${SEEDED_PHOTOS}/${name}`);
    }
    if (route.startsWith('list/')) {
      const { prefix } = await request.json();
      const { rows, ok } = await objects(`?bucket_id=eq.${encodeURIComponent(route.slice(5))}&name=like.${encodeURIComponent(`${prefix}/*`)}`);
      return ok ? Response.json(rows.map(({ name }) => ({ name: name.slice(prefix.length + 1) }))) : refuse();
    }
    const [bucket, ...parts] = route.split('/');
    const name = decodeURIComponent(parts.join('/'));
    const key = `${bucket}/${name}`;
    if (request.method === 'GET') {
      const { ok, rows } = await objects(`?bucket_id=eq.${encodeURIComponent(bucket)}&name=eq.${encodeURIComponent(name)}`);
      const file = ok && rows.length === 1 && this.files.get(key);
      return file ? new Response(file.body, { headers: { 'content-type': file.type } }) : refuse(404);
    }
    if (!name && request.method === 'DELETE') {
      const { prefixes } = (await request.json()) as { prefixes: string[] };
      const names = prefixes.map((name) => `"${name}"`).join(',');
      const { ok, rows } = await objects(`?bucket_id=eq.${encodeURIComponent(bucket)}&name=in.(${encodeURIComponent(names)})`, { method: 'DELETE' });
      if (!ok) return refuse();
      for (const { name } of rows) this.files.delete(`${bucket}/${name}`);
      return Response.json(rows);
    }
    if (name && request.method === 'POST') {
      let type = request.headers.get('content-type') ?? '';
      let body: ArrayBuffer;
      if (type.startsWith('multipart/')) {
        const file = [...(await request.formData()).values()].find((value) => typeof value !== 'string') as File;
        [body, type] = [await file.arrayBuffer(), file.type];
      } else body = await request.arrayBuffer();
      const { ok } = await objects('?on_conflict=bucket_id,name', {
        method: 'POST', body: { bucket_id: bucket, name }, prefer: 'resolution=merge-duplicates',
      });
      if (!ok) return refuse();
      this.files.set(key, { body, type });
      return Response.json({ Id: name, Key: key });
    }
    return refuse(404);
  }

  async listen(port: number): Promise<{ url: string; close: () => void }> {
    const cors = {
      'access-control-allow-origin': '*',
      'access-control-allow-headers': '*, authorization, apikey, content-type, x-client-info, prefer, accept-profile, content-profile, x-upsert',
      'access-control-allow-methods': '*',
    };
    const server = createHttpServer(async (req, res) => {
      if (req.method === 'OPTIONS') { res.writeHead(204, cors).end(); return; }
      const chunks: Buffer[] = [];
      for await (const chunk of req) chunks.push(chunk);
      const headers = new Headers(Object.entries(req.headers).filter(([k]) => !['host', 'connection', 'content-length'].includes(k)) as [string, string][]);
      const body = chunks.length && req.method !== 'GET' && req.method !== 'HEAD' ? new Uint8Array(Buffer.concat(chunks)) : undefined;
      const response = await this.handle(new Request(`http://localhost${req.url}`, { method: req.method, headers, body }))
        .catch((error) => Response.json({ message: String(error) }, { status: 500 }));
      const out = Object.fromEntries([...response.headers].filter(([k]) => !['content-encoding', 'transfer-encoding', 'content-length'].includes(k)));
      res.writeHead(response.status, { ...out, ...cors }).end(Buffer.from(await response.arrayBuffer()));
    });
    server.listen(port, '127.0.0.1');
    await once(server, 'listening');
    return { url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, close: () => server.close() };
  }
}
