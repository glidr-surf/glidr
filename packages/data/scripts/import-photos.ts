import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Client, RequestError } from '../src/client.ts';
import { all, plain } from './shared.ts';

const AT_ONCE = 8;
const YEAR = 'max-age=31536000';

interface Photo { shaper: string; name: string; image: string; ink: 'red' | 'blue' | 'yellow' }
interface Named { id: string; name: string }
interface SavedBoard extends Named { shaper_id: string }
interface SavedImage { id: string; owner_id: string; uploaded_by: string | null; ink: string | null }
interface StoredFile { etag: string; cache_control: string }

const folder = process.argv[2];
if (!folder) throw new Error('Usage: SB_URL=… SB_SERVICE_KEY=… pnpm --filter @glidr/data photos <folder of <shaper>/<board>.webp>');

const photos: Photo[] = JSON.parse(readFileSync(new URL('../catalogue/photos.json', import.meta.url), 'utf8'));
const client = new Client(process.env.SB_URL!, process.env.SB_SERVICE_KEY!);

async function storedFile(path: string): Promise<StoredFile | null> {
  try {
    return await (await client.request(`/storage/v1/object/info/images/${path}`, { method: 'GET' })).json();
  } catch (error) {
    if (error instanceof RequestError && (error.status === 404 || error.status === 400)) return null;
    throw error;
  }
}

const shapers = new Map((await all<Named>(client, 'shapers', { select: 'id,name' })).map(({ id, name }) => [id, plain(name)]));
const boards = new Map(
  (await all<SavedBoard>(client, 'boards', { select: 'id,name,shaper_id' })).map(({ id, name, shaper_id }) => [`${shapers.get(shaper_id)}/${plain(name)}`, id]),
);
const images = new Map<string, SavedImage[]>();
for (const image of await all<SavedImage>(client, 'images', { select: 'id,owner_id,uploaded_by,ink', owner_type: 'eq.board' })) {
  images.set(image.owner_id, [...(images.get(image.owner_id) ?? []), image]);
}

const count = { added: 0, replaced: 0, unchanged: 0, 'left to a surfer': 0, 'without a file': 0, 'without a board': 0 };

async function publish({ shaper, name, ink }: Photo): Promise<keyof typeof count> {
  const key = `${plain(shaper)}/${plain(name)}`;
  const file = join(folder!, `${key}.webp`);
  if (!existsSync(file)) return 'without a file';
  const owner_id = boards.get(key);
  if (!owner_id) return 'without a board';
  const saved = images.get(owner_id) ?? [];
  if (saved.some(({ uploaded_by }) => uploaded_by)) return 'left to a surfer';

  const path = `board/${owner_id}/cutout.webp`;
  const bytes = readFileSync(file);
  const stored = saved.length === 1 && saved[0]!.ink === ink ? await storedFile(path) : null;
  if (stored?.etag.includes(createHash('md5').update(bytes).digest('hex')) && stored.cache_control === YEAR) return 'unchanged';

  await client.delete('images', { owner_type: 'eq.board', owner_id: `eq.${owner_id}`, uploaded_by: 'is.null' });
  await client.request(`/storage/v1/object/images/${path}`, {
    method: 'POST',
    headers: { 'content-type': 'image/webp', 'cache-control': YEAR, 'x-upsert': 'true' },
    body: bytes,
  });
  await client.upsert('images', { owner_type: 'board', owner_id, path, position: 0, uploaded_by: null, ink }, { onConflict: 'id' });
  return saved.length ? 'replaced' : 'added';
}

const waiting = photos.values();
await Promise.all(Array.from({ length: AT_ONCE }, async () => {
  for (const photo of waiting) count[await publish(photo)] += 1;
}));
console.log(Object.entries(count).map(([what, boards]) => `${boards} ${what}`).join(', '));
