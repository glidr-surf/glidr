import { randomUUID } from 'node:crypto';
import { Client } from '../src/client.ts';
import type { StockSize } from '../src/types.ts';
import { ANON_KEY, Platform, SERVICE_KEY, sessionFor } from './platform.ts';

const ORIGIN = 'http://glidr.sim';

export type Fault = 'request lost' | 'reply lost';

export class World {
  readonly anon: Client;
  readonly catalogue: Client;
  private readonly admin: Client;
  private readonly platform: Platform;
  private readsToDrop = 0;
  private fault: { kind: Fault; writesUntil: number } | null = null;

  private constructor(platform: Platform) {
    this.platform = platform;
    const direct: typeof fetch = (input, init) => platform.handle(new Request(input, init));
    this.anon = new Client(ORIGIN, ANON_KEY, { fetch: this.network });
    this.catalogue = new Client(ORIGIN, SERVICE_KEY, { fetch: this.network });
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

  addVideo(boardId: string, youtube: string): Promise<void> {
    return this.admin.upsert('board_videos', { board_id: boardId, youtube, critic: 'Noel Salas', about: 'Surf n Show', minutes: 14 }, { onConflict: 'board_id,youtube' });
  }

  listStock(boardId: string, sizes: StockSize[], constructions: string[] | null): Promise<void> {
    return this.admin.update('boards', { id: `eq.${boardId}` }, { stock_sizes: sizes, constructions });
  }

  async download(url: string): Promise<string> {
    const response = await this.platform.handle(new Request(url));
    if (!response.ok) return 'BROKEN';
    const path = new URL(url).pathname;
    if (!path.includes('/images/opinion/')) return response.text();
    const format = path.split('.').pop();
    if (response.headers.get('content-type') !== `image/${format}`) return 'WRONG FORMAT';
    return `${await response.text()}.${format}`;
  }

  dropOneRead(): void {
    this.readsToDrop = 1;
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
