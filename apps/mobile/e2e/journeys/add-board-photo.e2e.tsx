import { screen, waitFor } from '@testing-library/react-native';
import { getBoard } from '@glidr/data';
import { renderApp } from '../support/renderApp';
import { createTestUser, signInSingleton, cleanupUser, type TestUser } from '../support/auth';
import { admin, visitor } from '../support/db';

jest.mock('../../src/lib/pickImage', () => ({
  pickImage: jest.fn(async () => ({
    uri: 'file:///fixture.jpg',
    blob: new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46])], { type: 'image/jpeg' }),
    ext: 'jpg',
    contentType: 'image/jpeg',
  })),
}));

let user: TestUser;
const suffix = Date.now().toString(36);
const shaperName = `E2Eps${suffix}`;
const modelName = `E2Epm${suffix}`;

async function findBoardId(): Promise<string | undefined> {
  const [board] = await admin.select<{ id: string }>('boards', { select: 'id', name: `eq.${modelName}` });
  return board?.id;
}

beforeEach(async () => {
  user = await createTestUser();
  await signInSingleton(user);
});

afterEach(async () => {
  const boardId = await findBoardId();
  if (boardId) {
    await admin.deleteFiles(await admin.listFiles(`board/${boardId}`));
    await admin.delete('images', { owner_id: `eq.${boardId}` });
    await admin.delete('boards', { id: `eq.${boardId}` });
  }
  await admin.delete('shapers', { name: `eq.${shaperName}` });
  await cleanupUser(user);
});

describe('add board with photo', () => {
  it('uploads the picked photo and exposes it as Board.imageUrl', async () => {
    const { user: ue } = renderApp('/add-board');

    await waitFor(() => expect(screen.getByText('THE BASICS')).toBeTruthy());
    await ue.press(screen.getByTestId('add-board-photo'));
    await waitFor(() => expect(screen.queryByText('ADD PHOTO')).toBeNull());
    await ue.type(screen.getByPlaceholderText('e.g. Christenson'), shaperName);
    await ue.type(screen.getByPlaceholderText('e.g. Flat Tracker'), modelName);
    await ue.press(screen.getByText('NEXT'));

    await waitFor(() => expect(screen.getByText('WHAT KIND OF BOARD?')).toBeTruthy());
    await ue.press(screen.getByText('FISH'));
    await ue.press(screen.getByText('NEXT'));

    await waitFor(() => expect(screen.getByText('DIMENSIONS')).toBeTruthy());
    await ue.press(screen.getByText('ADD BOARD'));

    await screen.findByText(modelName);

    const boardId = await findBoardId();
    expect(boardId).toBeTruthy();

    const images = await admin.select<{ path: string; uploaded_by: string }>('images', { select: 'path,uploaded_by', owner_id: `eq.${boardId}` });
    expect(images).toEqual([{ path: expect.stringContaining(`board/${boardId}/`), uploaded_by: user.userId }]);
    expect(await admin.listFiles(`board/${boardId}`)).toEqual([images[0].path]);

    const board = await getBoard(visitor, boardId!);
    expect((await fetch(board!.imageUrl!)).status).toBe(200);
  });
});
