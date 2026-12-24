import type { Client, Filters } from '../src/client.ts';
import type { Angle, Ink } from '../src/types.ts';

const PAGE = 1000;

export const plain = (name: string) =>
  name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/^the\s+/, '').replace(/[^a-z0-9]/g, '');

export async function all<Row>(client: Client, table: string, filters: Filters): Promise<Row[]> {
  const rows: Row[] = [];
  for (let offset = 0; ; offset += PAGE) {
    const page = await client.select<Row>(table, { ...filters, order: 'id', limit: PAGE, offset });
    rows.push(...page);
    if (page.length < PAGE) return rows;
  }
}

export type Picture = { angle: 'deck'; ink: Ink } | { angle: Angle; ink: null };

export const picturePath = (boardId: string, angle: Picture['angle']) => `board/${boardId}/${angle === 'deck' ? 'cutout' : angle}.webp`;

export async function savePicture(client: Client, boardId: string, { angle, ink }: Picture, file: ArrayBuffer): Promise<void> {
  const path = picturePath(boardId, angle);
  await client.delete('images', { owner_type: 'eq.board', owner_id: `eq.${boardId}`, angle: `eq.${angle}`, uploaded_by: 'is.null' });
  await client.uploadFile(path, file, 'image/webp');
  await client.upsert('images', { owner_type: 'board', owner_id: boardId, path, position: 0, uploaded_by: null, ink, angle }, { onConflict: 'id' });
}
