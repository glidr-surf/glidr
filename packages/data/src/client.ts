export interface Session {
  access_token: string;
  refresh_token: string;
  expires_at: number;
  user: { id: string; email?: string };
}

export interface SessionStore {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}

export type Filters = Record<string, string | number | undefined>;

export interface ClientOptions {
  store?: SessionStore;
  session?: Session;
  fetch?: typeof fetch;
}

const REFRESH_BEFORE_EXPIRY_MS = 60_000;

export class RequestError extends Error {
  readonly status: number;
  readonly code: string | undefined;

  constructor(status: number, code: string | undefined, message: string) {
    super(message);
    this.name = 'RequestError';
    this.status = status;
    this.code = code;
  }
}

export class Client {
  private readonly url: string;
  private readonly key: string;
  private readonly store: SessionStore | undefined;
  private readonly storeKey: string;
  private readonly send: typeof fetch;
  private readonly listeners = new Set<(session: Session | null) => void>();
  private readonly restored: Promise<void>;
  private current: Session | null;
  private refreshing: Promise<Session | null> | null = null;

  constructor(url: string, key: string, options: ClientOptions = {}) {
    this.url = url;
    this.key = key;
    this.store = options.store;
    this.storeKey = `sb-${new URL(url).hostname.split('.')[0]}-auth-token`;
    this.send = options.fetch ?? ((input, init) => fetch(input, init));
    this.current = options.session ?? null;
    this.restored = this.restore();
  }

  select<Row>(table: string, filters: Filters): Promise<Row[]> {
    return this.rest(table, filters);
  }

  async insert<Row>(table: string, row: object, select: string): Promise<Row> {
    const [created] = await this.rest<Row[]>(table, { select }, 'POST', row, 'return=representation');
    return created;
  }

  async upsert(table: string, row: object, options: { onConflict: string; ignoreDuplicates?: boolean }): Promise<void> {
    const resolution = options.ignoreDuplicates ? 'ignore-duplicates' : 'merge-duplicates';
    await this.rest(table, { on_conflict: options.onConflict }, 'POST', row, `return=minimal,resolution=${resolution}`);
  }

  async update(table: string, filters: Filters, changes: object): Promise<void> {
    await this.rest(table, filters, 'PATCH', changes, 'return=minimal');
  }

  async delete(table: string, filters: Filters): Promise<void> {
    await this.rest(table, filters, 'DELETE', undefined, 'return=minimal');
  }

  read<Result>(name: string, args: Filters): Promise<Result> {
    return this.rest(`rpc/${name}`, args);
  }

  rpc<Result = void>(name: string, args: object = {}): Promise<Result> {
    return this.rest(`rpc/${name}`, {}, 'POST', args);
  }

  invoke<Result>(name: string, body: object): Promise<Result> {
    return this.json(`/functions/v1/${name}`, 'POST', body);
  }

  fileUrl(path: string): string {
    return `${this.url}/storage/v1/object/public/images/${path}`;
  }

  async listFiles(folder: string): Promise<string[]> {
    const files = await this.json<{ name: string }[]>('/storage/v1/object/list/images', 'POST', { prefix: folder });
    return files.map(({ name }) => `${folder}/${name}`);
  }

  async deleteFiles(paths: string[]): Promise<void> {
    if (paths.length > 0) await this.json('/storage/v1/object/images', 'DELETE', { prefixes: paths });
  }

  async uploadFile(path: string, file: Blob | ArrayBuffer, contentType: string): Promise<void> {
    await this.request(`/storage/v1/object/images/${path}`, {
      method: 'POST',
      headers: { 'content-type': contentType, 'x-upsert': 'true' },
      body: file,
    });
  }

  async sendCode(email: string): Promise<void> {
    await this.auth('otp', { email, create_user: true });
  }

  async verifyCode(email: string, token: string): Promise<Session> {
    const session = await this.newSession('verify', { email, token, type: 'email' });
    await this.become(session);
    return session;
  }

  async signOut(): Promise<void> {
    await this.restored;
    const session = this.current;
    await this.become(null);
    if (session) await this.auth('logout?scope=local', {}, session.access_token).catch(() => undefined);
  }

  async session(): Promise<Session | null> {
    await this.restored;
    const session = this.current;
    if (!session || session.expires_at * 1000 - Date.now() > REFRESH_BEFORE_EXPIRY_MS) return session;
    this.refreshing ??= this.refresh(session).finally(() => { this.refreshing = null; });
    return this.refreshing;
  }

  onSession(listener: (session: Session | null) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  async request(path: string, init: { method: string; headers?: Record<string, string>; body?: BodyInit }): Promise<Response> {
    const attempt = async () => this.deliver(path, init, (await this.session())?.access_token);
    if (init.method !== 'GET') return attempt();
    return attempt().catch((error) => {
      if (error instanceof RequestError) throw error;
      return attempt();
    });
  }

  private async restore(): Promise<void> {
    if (this.current || !this.store) return;
    try {
      const saved: Session | null = JSON.parse((await this.store.getItem(this.storeKey)) ?? 'null');
      if (saved?.access_token && saved.refresh_token && saved.expires_at && saved.user) this.current = saved;
    } catch {
      this.current = null;
    }
  }

  private async refresh(expiring: Session): Promise<Session | null> {
    try {
      const next = await this.newSession('token?grant_type=refresh_token', { refresh_token: expiring.refresh_token });
      if (this.current === expiring) await this.become(next);
    } catch (error) {
      const refused = error instanceof RequestError && error.status >= 400 && error.status < 500 && error.status !== 429;
      if (refused && this.current === expiring) await this.become(null);
      else if (!refused && expiring.expires_at * 1000 <= Date.now()) throw error;
    }
    return this.current;
  }

  private async become(session: Session | null): Promise<void> {
    await this.restored;
    this.current = session;
    if (session) await this.store?.setItem(this.storeKey, JSON.stringify(session));
    else await this.store?.removeItem(this.storeKey);
    if (this.current === session) for (const listener of this.listeners) listener(session);
  }

  private async newSession(route: string, body: object): Promise<Session> {
    const { access_token, refresh_token, expires_in, user } = await this.auth<Omit<Session, 'expires_at'> & { expires_in: number }>(route, body);
    return { access_token, refresh_token, user, expires_at: Math.floor(Date.now() / 1000) + expires_in };
  }

  private async auth<Result>(route: string, body: object, token?: string): Promise<Result> {
    const response = await this.deliver(`/auth/v1/${route}`, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
    }, token);
    return response.status === 204 ? (undefined as Result) : response.json();
  }

  private async rest<Result>(route: string, filters: Filters, method = 'GET', body?: object, prefer?: string): Promise<Result> {
    const query = Object.entries(filters)
      .filter(([, value]) => value !== undefined)
      .map(([name, value]) => `${name}=${encodeURIComponent(value!)}`)
      .join('&');
    return this.json(`/rest/v1/${route}${query && `?${query}`}`, method, body, prefer);
  }

  private async json<Result>(path: string, method: string, body?: object, prefer?: string): Promise<Result> {
    const response = await this.request(path, {
      method,
      headers: { 'content-type': 'application/json', ...(prefer && { prefer }) },
      body: body && JSON.stringify(body),
    });
    const text = await response.text();
    return text ? JSON.parse(text) : (undefined as Result);
  }

  private async deliver(path: string, init: { method: string; headers?: Record<string, string>; body?: BodyInit }, token?: string): Promise<Response> {
    const bearer = token ?? (this.key.startsWith('eyJ') ? this.key : undefined);
    const response = await this.send(`${this.url}${path}`, {
      ...init,
      headers: { ...init.headers, apikey: this.key, ...(bearer && { authorization: `Bearer ${bearer}` }) },
    });
    if (response.ok) return response;
    const text = await response.text();
    let failure: { code?: string | number; error_code?: string; message?: string; msg?: string } = {};
    try { failure = JSON.parse(text); } catch { failure = { message: text }; }
    throw new RequestError(response.status, String(failure.error_code ?? failure.code ?? ''), failure.message ?? failure.msg ?? `Request failed: ${response.status}`);
  }
}

export function sameNameAnyCase(name: string): string {
  return `^${name.replace(/[\\^$.*+?()[\]{}|]/g, '\\$&')}$`;
}
