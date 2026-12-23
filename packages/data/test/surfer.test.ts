import { expect, it } from 'vitest';
import {
  createProfile, deleteAccount, getBoards, getProfile, isUsernameAvailable, submitBoard, submitShaper, uploadImage,
} from '../src/index';
import { createTestUser, serviceClient, type TestUser } from './helpers';

const setAvatar = (by: TestUser, ownerId: string) =>
  uploadImage(by.client, {
    ownerType: 'profile', ownerId, file: new Blob(['x'], { type: 'image/jpeg' }), ext: 'jpg', contentType: 'image/jpeg',
  });

it('a surfer signs up, changes photo, meets a forger, and leaves without a trace', async () => {
  const admin = serviceClient();
  const filesOf = async (id: string) => (await admin.storage.from('images').list(`profile/${id}`)).data;
  const [surfer, forger] = [await createTestUser(), await createTestUser()];
  const username = `Surfer_${surfer.userId.slice(0, 8)}`;

  await createProfile(surfer.client, { id: surfer.userId, username });
  expect(await isUsernameAvailable(forger.client, username.toUpperCase())).toBe(false);
  await expect(createProfile(forger.client, { id: forger.userId, username: username.toUpperCase() })).rejects.toBeTruthy();
  await createProfile(forger.client, { id: forger.userId, username: `${username}_b` });

  await expect(setAvatar(forger, surfer.userId)).rejects.toBeTruthy();
  expect(await filesOf(surfer.userId)).toEqual([]);
  await setAvatar(surfer, surfer.userId);
  await setAvatar(surfer, surfer.userId);
  const profile = await getProfile(forger.client, surfer.userId);
  expect((await fetch(profile!.avatarUrl!)).status).toBe(200);

  const [board] = await getBoards(surfer.client, { limit: 1 });
  expect(await submitShaper(surfer.client, { name: board.shaper.toUpperCase() })).toBe(board.shaperId);
  expect(await submitBoard(surfer.client, { ...board, name: board.name.toLowerCase() })).toBe(board.id);

  for (const { client, userId } of [surfer, forger]) await deleteAccount(client, userId);
  expect((await admin.auth.admin.getUserById(surfer.userId)).data.user).toBeNull();
  expect(await filesOf(surfer.userId)).toEqual([]);
});
