import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Client } from '../src/client.ts';
import type { FinSetup } from '../src/types.ts';
import { all, plain } from './shared.ts';

const AT_ONCE = 8;
const SETUPS: Record<string, FinSetup[]> = { SINGLE: ['SINGLE'], TWIN: ['TWIN'], THRUSTER: ['TRI'], QUAD: ['QUAD'], TWO_PLUS_ONE: ['2+1'], FIVE: ['TRI', 'QUAD'] };
const SYSTEMS: Record<string, string> = { FCS: 'FCS', FCS2: 'FCS II', FUTURES: 'Futures', BOX: 'US box', GLASS_ON: 'Glass-on' };

interface CatalogueFin { maker: string; name: string; setups: string[]; system: string[]; sizes: string[]; url: string }
interface SavedFin { id: string; maker: string; name: string }

const folder = process.argv[2];
if (!folder) throw new Error('Usage: SB_URL=… SB_SERVICE_KEY=… pnpm --filter @glidr/data fins <folder of <maker>/<name>.webp>');

const catalogue: CatalogueFin[] = JSON.parse(readFileSync(new URL('../catalogue/fins.json', import.meta.url), 'utf8'));
const client = new Client(process.env.SB_URL!, process.env.SB_SERVICE_KEY!);
const keyOf = ({ maker, name }: { maker: string; name: string }) => `${plain(maker)}/${plain(name)}`;

function idFor(key: string): string {
  const h = createHash('sha1').update(`glidr:${key}`).digest('hex');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-5${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

const saved = new Map((await all<SavedFin>(client, 'fins', { select: 'id,maker,name', status: 'eq.approved' })).map((fin) => [keyOf(fin), fin.id]));
const fins = catalogue.map(({ maker, name, setups, system, sizes, url }) => {
  const key = keyOf({ maker, name });
  return {
    key,
    row: {
      id: saved.get(key) ?? idFor(`fin/${key}`), maker, name, sizes, source_url: url, submitted_by: null,
      setups: [...new Set(setups.flatMap((setup) => SETUPS[setup]))], systems: system.map((one) => SYSTEMS[one]),
    },
  };
});
await client.upsert('fins', fins.map(({ row }) => row), { onConflict: 'id' });

const pictured = new Map((await all<{ id: string; owner_id: string; path: string }>(client, 'images', { select: 'id,owner_id,path', owner_type: 'eq.fin' })).map((image) => [image.owner_id, image]));
const count = { added: 0, replaced: 0, unchanged: 0, 'without a picture': 0 };

async function publish(finId: string, key: string): Promise<keyof typeof count> {
  const file = join(folder!, `${key}.webp`);
  if (!existsSync(file)) return 'without a picture';
  const bytes = readFileSync(file);
  const path = `fin/${finId}/${createHash('md5').update(bytes).digest('hex').slice(0, 12)}.webp`;
  const old = pictured.get(finId);
  if (old?.path === path) return 'unchanged';
  await client.uploadFile(path, new Uint8Array(bytes).buffer, 'image/webp');
  if (old) await client.update('images', { id: `eq.${old.id}` }, { path });
  else await client.upsert('images', { owner_type: 'fin', owner_id: finId, path, uploaded_by: null }, { onConflict: 'id' });
  if (old) await client.deleteFiles([old.path]);
  return old ? 'replaced' : 'added';
}

const waiting = fins.values();
await Promise.all(Array.from({ length: AT_ONCE }, async () => {
  for (const { row, key } of waiting) count[await publish(row.id, key)] += 1;
}));
console.log(`${fins.length} fins, ${fins.length - saved.size} new. Pictures: ${Object.entries(count).map(([what, many]) => `${many} ${what}`).join(', ')}`);
