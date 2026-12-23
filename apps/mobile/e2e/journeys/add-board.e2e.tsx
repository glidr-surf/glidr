import { screen, waitFor } from '@testing-library/react-native';
import { renderApp } from '../support/renderApp';
import { createTestUser, signInSingleton, cleanupUser, type TestUser } from '../support/auth';
import { admin } from '../support/db';

let user: TestUser;
const suffix = Date.now().toString(36);
const shaperName = `E2Es${suffix}`;
const modelName = `E2Em${suffix}`;

beforeEach(async () => {
  user = await createTestUser();
  await signInSingleton(user);
});

afterEach(async () => {
  await admin.delete('boards', { name: `eq.${modelName}` });
  await admin.delete('shapers', { name: `eq.${shaperName}` });
  await cleanupUser(user);
});

describe('add board', () => {
  it('walks the 3-step wizard and persists a public board', async () => {
    const { user: ue } = renderApp('/add-board');

    await waitFor(() => expect(screen.getByText('THE BASICS')).toBeTruthy());
    await ue.type(screen.getByPlaceholderText('e.g. Christenson'), shaperName);
    await ue.type(screen.getByPlaceholderText('e.g. Flat Tracker'), modelName);
    await ue.press(screen.getByText('NEXT'));

    await waitFor(() => expect(screen.getByText('WHAT KIND OF BOARD?')).toBeTruthy());
    await ue.press(screen.getByText('FISH'));
    await ue.press(screen.getByText('NEXT'));

    await waitFor(() => expect(screen.getByText('DIMENSIONS')).toBeTruthy());
    await ue.press(screen.getByText('ADD BOARD'));

    await waitFor(async () => {
      const boards = await admin.select('boards', { select: 'type,status,shapers(name,status)', name: `eq.${modelName}` });
      expect(boards).toEqual([{ type: 'FISH', status: 'approved', shapers: { name: shaperName, status: 'approved' } }]);
    });
  });
});
