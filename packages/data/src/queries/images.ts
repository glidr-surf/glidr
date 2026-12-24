import type { Client } from '../client.ts';
import type { Ink, Photo } from '../types.ts';

const folder = (opinionId: string) => `opinion/${opinionId}`;

export async function opinionPhotos(client: Client, opinionIds: string[]): Promise<Map<string, Photo>> {
  if (opinionIds.length === 0) return new Map();
  const rows = await client.select<{ id: string; owner_id: string; path: string; ink: Ink }>('images', {
    select: 'id,owner_id,path,ink',
    owner_type: 'eq.opinion',
    owner_id: `in.(${opinionIds.join(',')})`,
    ink: 'not.is.null',
  });
  return new Map(rows.map(({ id, owner_id, path, ink }) => [owner_id, { url: `${client.fileUrl(path)}?v=${id}`, ink }]));
}

export async function savePhoto(client: Client, opinionId: string, photo: { file: Blob | ArrayBuffer; ink: Ink }): Promise<void> {
  const path = `${folder(opinionId)}/${Date.now()}.png`;
  await client.uploadFile(path, photo.file, 'image/png');
  await client.rpc('save_image', { p_owner_type: 'opinion', p_owner_id: opinionId, p_path: path, p_ink: photo.ink });
}

export async function removePhoto(client: Client, opinionId: string): Promise<void> {
  await client.delete('images', { owner_type: 'eq.opinion', owner_id: `eq.${opinionId}` });
  await client.deleteFiles(await client.listFiles(folder(opinionId)));
}
