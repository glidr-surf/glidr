import { randomUUID } from 'node:crypto';
import { Client } from '../src/client.ts';
import { ANON_KEY, Platform, SERVICE_KEY, sessionFor } from './platform.ts';

const ORIGIN = 'http://glidr.sim';

export type Fault = 'request lost' | 'reply lost';

export class World {
  readonly anon: Client;
  private readonly admin: Client;
  private readonly platform: Platform;
  private readsToDrop = 0;
  private fault: { kind: Fault; writesUntil: number } | null = null;

  private constructor(platform: Platform) {
    this.platform = platform;
    const direct: typeof fetch = (input, init) => platform.handle(new Request(input, init));
    this.anon = new Client(ORIGIN, ANON_KEY, { fetch: this.network });
    this.admin = new Client(ORIGIN, SERVICE_KEY, { fetch: direct });
  }

  static async start(): Promise<World> {
    return new World(await Platform.start());
  }

  stop(): Promise<void> {
    return this.platform.stop();
  }

  reset(): Promise<void> {
    this.fault = null;
    return this.platform.reset();
  }

  async login(): Promise<{ id: string; client: Client }> {
    const response = await this.admin.request('/auth/v1/admin/users', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: `${randomUUID()}@glidr.sim` }),
    });
    const { id } = await response.json();
    const client = new Client(ORIGIN, ANON_KEY, { session: sessionFor({ id }), fetch: this.network });
    return { id, client };
  }

  async download(url: string): Promise<string> {
    const response = await this.platform.handle(new Request(url));
    return response.ok ? response.text() : 'BROKEN';
  }

  dropOneRead(): void {
    this.readsToDrop = 1;
  }

  async strayProfileFiles(): Promise<string[]> {
    const response = await this.admin.request('/rest/v1/objects?select=name,owner&name=like.profile/*', {
      method: 'GET', headers: { 'accept-profile': 'storage' },
    });
    const files: { name: string; owner: string }[] = await response.json();
    const profiles = await this.anon.select<{ id: string }>('profiles', { select: 'id' });
    const surfers = new Set(profiles.map(({ id }) => id));
    return files.filter(({ name, owner }) => !surfers.has(owner) || !name.startsWith(`profile/${owner}/`)).map(({ name }) => name);
  }

  async withFault<T>(fault: { kind: Fault; writesUntil: number } | null, run: () => Promise<T>): Promise<T> {
    this.fault = fault;
    try {
      return await run();
    } finally {
      this.fault = null;
    }
  }

  private readonly network: typeof fetch = async (input, init) => {
    const request = new Request(input, init);
    const write = request.method !== 'GET';
    if (!write && this.readsToDrop > 0) {
      this.readsToDrop--;
      throw new TypeError('fetch failed');
    }
    const fault = write && this.fault && this.fault.writesUntil-- === 0 ? this.fault.kind : null;
    if (fault === 'request lost') throw new TypeError('fetch failed');
    const response = await this.platform.handle(request);
    if (fault === 'reply lost') throw new TypeError('fetch failed');
    return response;
  };
}
