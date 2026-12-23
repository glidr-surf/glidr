import type { SupabaseClient } from '@supabase/supabase-js';

export function imagePublicUrl(client: SupabaseClient, path: string, version?: string): string {
  const url = client.storage.from('images').getPublicUrl(path).data.publicUrl;
  // version token (the images row id) busts the expo-image / browser cache when a photo is re-uploaded
  return version ? `${url}?v=${version}` : url;
}

export interface PrimaryImage {
  path: string;
  id: string;
}

/** Map of owner_id -> primary (lowest position) image {path, id}, for one owner_type. */
export async function fetchPrimaryImagePaths(
  client: SupabaseClient,
  ownerType: 'board' | 'opinion' | 'profile' | 'shaper',
  ownerIds: string[],
): Promise<Map<string, PrimaryImage>> {
  if (ownerIds.length === 0) return new Map();
  const { data, error } = await client
    .from('images')
    .select('owner_id, path, position, id')
    .eq('owner_type', ownerType)
    .in('owner_id', ownerIds)
    .order('position', { ascending: true });
  if (error) throw error;
  const map = new Map<string, PrimaryImage>();
  for (const row of data ?? []) {
    if (!map.has(row.owner_id as string)) map.set(row.owner_id as string, { path: row.path as string, id: row.id as string });
  }
  return map;
}

export type ImageOwnerType = 'board' | 'opinion' | 'profile' | 'shaper';

export async function uploadImage(
  client: SupabaseClient,
  opts: {
    ownerType: ImageOwnerType;
    ownerId: string;
    file: Blob | ArrayBuffer;
    ext: string;
    contentType: string;
  },
): Promise<void> {
  const path = `${opts.ownerType}/${opts.ownerId}/${Date.now()}.${opts.ext}`;

  const up = await client.storage.from('images').upload(path, opts.file, {
    contentType: opts.contentType,
    upsert: true,
  });
  if (up.error) throw up.error;

  const { error } = await client.rpc('save_image', {
    p_owner_type: opts.ownerType,
    p_owner_id: opts.ownerId,
    p_path: path,
  });
  if (error) throw error;
}

/** Map of owner_id -> ALL image paths (ordered by position), for one owner_type. */
export async function fetchAllImagePaths(
  client: SupabaseClient,
  ownerType: ImageOwnerType,
  ownerIds: string[],
): Promise<Map<string, string[]>> {
  if (ownerIds.length === 0) return new Map();
  const { data, error } = await client
    .from('images')
    .select('owner_id, path, position')
    .eq('owner_type', ownerType)
    .in('owner_id', ownerIds)
    .order('position', { ascending: true });
  if (error) throw error;
  const map = new Map<string, string[]>();
  for (const r of data ?? []) {
    const arr = map.get(r.owner_id as string) ?? [];
    arr.push(r.path as string);
    map.set(r.owner_id as string, arr);
  }
  return map;
}
