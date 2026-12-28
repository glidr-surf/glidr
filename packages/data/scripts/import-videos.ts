import { readFileSync } from 'node:fs';
import { Client } from '../src/client.ts';
import { all, plain } from './shared.ts';

const CRITICS = {
  salas: { critic: 'Noel Salas', about: 'Surf n Show' },
  wooly: { critic: 'Wooly TV', about: 'Owns a surf shop, Star Surf' },
};

interface Video { shaper: string; name: string; youtube: string; critic: keyof typeof CRITICS; minutes: number }
interface SavedVideo { board_id: string; youtube: string }

const videos: Video[] = JSON.parse(readFileSync(new URL('../catalogue/videos.json', import.meta.url), 'utf8'));
const client = new Client(process.env.SB_URL!, process.env.SB_SERVICE_KEY!);

const shapers = new Map((await all<{ id: string; name: string }>(client, 'shapers', { select: 'id,name', status: 'eq.approved' })).map(({ id, name }) => [id, plain(name)]));
const boards = new Map((await all<{ id: string; name: string; shaper_id: string }>(client, 'boards', { select: 'id,name,shaper_id', status: 'eq.approved' }))
  .map(({ id, name, shaper_id }) => [`${shapers.get(shaper_id)}/${plain(name)}`, id]));

const rows = videos.flatMap(({ shaper, name, youtube, critic, minutes }) => {
  const board_id = boards.get(`${plain(shaper)}/${plain(name)}`);
  return board_id ? [{ board_id, youtube, minutes, ...CRITICS[critic] }] : [];
});
const wanted = new Set(rows.map(({ board_id, youtube }) => `${board_id}/${youtube}`));
const gone = (await client.select<SavedVideo>('board_videos', { select: 'board_id,youtube' })).filter(({ board_id, youtube }) => !wanted.has(`${board_id}/${youtube}`));

await client.upsert('board_videos', rows, { onConflict: 'board_id,youtube' });
for (const { board_id, youtube } of gone) await client.delete('board_videos', { board_id: `eq.${board_id}`, youtube: `eq.${youtube}` });
console.log(`${rows.length} videos on ${new Set(rows.map(({ board_id }) => board_id)).size} boards, ${gone.length} removed, ${videos.length - rows.length} without a board`);
