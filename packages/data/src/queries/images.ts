import type { Client } from '../client.ts';
import type { Ink } from '../types.ts';

const folder = (opinionId: string) => `opinion/${opinionId}`;

export async function savePhoto(client: Client, opinionId: string, photo: { file: Blob | ArrayBuffer; ink: Ink }): Promise<void> {
  const format = photo.file instanceof Blob && photo.file.type === 'image/webp' ? 'webp' : 'png';
  const path = `${folder(opinionId)}/${Date.now()}.${format}`;
  await client.uploadFile(path, photo.file, `image/${format}`);
  await client.rpc('save_image', { p_owner_type: 'opinion', p_owner_id: opinionId, p_path: path, p_ink: photo.ink });
}

export async function removePhoto(client: Client, opinionId: string): Promise<void> {
  await client.delete('images', { owner_type: 'eq.opinion', owner_id: `eq.${opinionId}` });
  await client.deleteFiles(await client.listFiles(folder(opinionId)));
}
