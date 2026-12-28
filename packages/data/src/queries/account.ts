import type { Client } from '../client.ts';
import { zip } from './zip.ts';

interface Photos {
  photos: string[];
  legacy_photos: string[];
}

function albums(data: Photos) {
  return [
    { bucket: 'images', folder: 'photos', paths: data.photos },
    { bucket: 'board-images', folder: 'legacy-photos', paths: data.legacy_photos },
  ];
}

async function requireAccount(client: Client, id: string): Promise<void> {
  if ((await client.session())?.user.id !== id) throw new Error('Your signed-in account changed. Please try again.');
}

export async function downloadMyData(client: Client): Promise<Blob> {
  const id = (await client.session())?.user.id;
  if (!id) throw new Error('Sign in to export your account');
  const account = await client.rpc<Photos & { account: { id: string } }>('export_account');
  if (account.account.id !== id) throw new Error('Your signed-in account changed. Please try again.');
  async function* entries() {
    yield { name: 'account.json', body: new Blob([JSON.stringify(account, null, 2)], { type: 'application/json' }) };
    for (const { bucket, folder, paths } of albums(account)) {
      for (const path of paths) {
        const segments = path.split('/');
        if (segments.some(s => s === '.' || s === '..' || !s)) throw new Error('Invalid photo path in export');
        const encoded = segments.map(encodeURIComponent).join('/');
        const photo = await client.request(`/storage/v1/object/${bucket}/${encoded}`, { method: 'GET' });
        yield { name: `${folder}/${encoded}`, body: await photo.blob() };
      }
    }
  }
  const archive = await zip(entries());
  await requireAccount(client, id);
  return archive;
}

export async function deleteAccount(client: Client, userId: string): Promise<void> {
  for (const { bucket, paths } of albums(await client.rpc<Photos>('begin_account_deletion', { p_account_id: userId }))) {
    for (let i = 0; i < paths.length; i += 100) {
      await requireAccount(client, userId);
      await client.request(`/storage/v1/object/${bucket}`, {
        method: 'DELETE', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ prefixes: paths.slice(i, i + 100) }),
      });
    }
  }
  await client.rpc('delete_account', { p_account_id: userId });
}
