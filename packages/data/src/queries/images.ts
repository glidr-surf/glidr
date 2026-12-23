import type { Client } from '../client.ts';

export type ImageOwnerType = 'board' | 'opinion' | 'profile' | 'shaper';

export async function imageUrls(client: Client, ownerType: ImageOwnerType, ownerIds: string[]): Promise<Map<string, string[]>> {
  const urls = new Map<string, string[]>();
  if (ownerIds.length === 0) return urls;
  const rows = await client.select<{ id: string; owner_id: string; path: string }>('images', {
    select: 'id,owner_id,path',
    owner_type: `eq.${ownerType}`,
    owner_id: `in.(${ownerIds.join(',')})`,
    order: 'position',
  });
  for (const { id, owner_id, path } of rows) {
    urls.set(owner_id, [...(urls.get(owner_id) ?? []), `${client.fileUrl(path)}?v=${id}`]);
  }
  return urls;
}

export async function uploadImage(
  client: Client,
  image: { ownerType: ImageOwnerType; ownerId: string; file: Blob | ArrayBuffer; ext: string; contentType: string },
): Promise<void> {
  const path = `${image.ownerType}/${image.ownerId}/${Date.now()}.${image.ext}`;
  await client.uploadFile(path, image.file, image.contentType);
  await client.rpc('save_image', { p_owner_type: image.ownerType, p_owner_id: image.ownerId, p_path: path });
}
