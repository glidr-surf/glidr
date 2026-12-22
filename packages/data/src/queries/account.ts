import type { SupabaseClient } from '@supabase/supabase-js';

/** Permanently delete the signed-in user's account. Sign out locally afterwards. */
export async function deleteAccount(client: SupabaseClient, userId: string): Promise<void> {
  // Avatar files first: once the login is gone, nobody has permission to remove them.
  const folder = `profile/${userId}`;
  const bucket = client.storage.from('images');
  const { data: files, error: listError } = await bucket.list(folder);
  if (listError) throw listError;
  if (files.length > 0) {
    const { error: removeError } = await bucket.remove(files.map((f) => `${folder}/${f.name}`));
    if (removeError) throw removeError;
  }

  const { error } = await client.rpc('delete_account');
  if (error) throw error;
}
