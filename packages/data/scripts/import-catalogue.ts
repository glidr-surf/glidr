import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { Client } from '../src/client.ts';
import type { BoardType, StockSize } from '../src/types.ts';
import { all, plain } from './shared.ts';

const BATCH = 500;

interface CatalogueBoard { shaper: string; name: string; type: BoardType; sizes: StockSize[]; url: string; constructions?: string[] }
interface Named { id: string; name: string }
interface SavedBoard extends Named { shaper_id: string }

const catalogue: CatalogueBoard[] = JSON.parse(readFileSync(new URL('../catalogue/boards.json', import.meta.url), 'utf8'));
const client = new Client(process.env.SB_URL!, process.env.SB_SERVICE_KEY!);

function idFor(key: string): string {
  const h = createHash('sha1').update(`glidr:${key}`).digest('hex');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-5${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

async function save(table: string, rows: object[]): Promise<void> {
  for (let i = 0; i < rows.length; i += BATCH) await client.upsert(table, rows.slice(i, i + BATCH), { onConflict: 'id' });
}

const shaperIds = new Map((await all<Named>(client, 'shapers', { select: 'id,name', status: 'eq.approved' })).map(({ id, name }) => [plain(name), id]));
const newShapers = [...new Set(catalogue.map(({ shaper }) => shaper))].filter((name) => !shaperIds.has(plain(name)));
await save('shapers', newShapers.map((name) => ({ id: idFor(plain(name)), name, status: 'approved' })));
for (const name of newShapers) shaperIds.set(plain(name), idFor(plain(name)));

const saved = new Map((await all<SavedBoard>(client, 'boards', { select: '*', status: 'eq.approved' })).map((board) => [`${board.shaper_id}/${plain(board.name)}`, board]));
const known: object[] = [];
const added: object[] = [];
for (const { shaper, name, type, sizes, url, constructions } of catalogue) {
  const shaper_id = shaperIds.get(plain(shaper))!;
  const board = saved.get(`${shaper_id}/${plain(name)}`);
  const facts = { name, stock_sizes: sizes.length ? sizes : null, source_url: url, constructions: constructions ?? null };
  const [length = null, width = null, thickness = null, volume = null] = sizes[Math.floor(sizes.length / 2)] ?? [];
  if (board) known.push({ ...board, ...facts });
  else added.push({ id: idFor(`${plain(shaper)}/${plain(name)}`), shaper_id, type, status: 'approved', length, width, thickness, volume, ...facts });
}
await save('boards', known);
await save('boards', added);
console.log(`${known.length} boards updated, ${added.length} added, ${newShapers.length} new shapers`);
