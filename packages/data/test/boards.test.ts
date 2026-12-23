import { describe, it, expect } from 'vitest';
import { getBoards, getBoard } from '../src/queries/boards';
import { anonClient, serviceClient } from './helpers';

const FLAT_TRACKER = '20000000-0000-0000-0000-00000000000a';

describe('getBoards', () => {
  it('returns approved boards with populated stats', async () => {
    const boards = await getBoards(anonClient());
    expect(boards.length).toBe(16);
    const ft = boards.find((b) => b.id === FLAT_TRACKER);
    expect(ft).toBeDefined();
    expect(ft!.shaper).toBe('Christenson');
    expect(ft!.rating).toBe(4.5);
    expect(ft!.opinionCount).toBe(2);
  });

  it('filters by type', async () => {
    const fish = await getBoards(anonClient(), { type: 'FISH' });
    expect(fish.length).toBeGreaterThanOrEqual(1);
    expect(fish.every((b) => b.type === 'FISH')).toBe(true);
    const types = new Set((await getBoards(anonClient())).map((b) => b.type));
    expect(types.has('EGG' as never)).toBe(false);
    expect(types).toEqual(new Set(['SHORT', 'FISH', 'MID', 'LOG', 'ALT']));
  });
});

describe('getBoards search', () => {
  const names = async (search: string) => (await getBoards(anonClient(), { search })).map((b) => b.name);

  it('ignores punctuation, case, spacing and word order', async () => {
    expect(await names("rnf '96")).toEqual(["RNF '96"]);
    expect(await names('rnf 96')).toEqual(["RNF '96"]);
    expect(await names('cimid')).toEqual(['CI MID']);
    expect(await names('christenson flat')).toEqual(['FLAT TRACKER']);
  });

  it('finds nothing for nonsense, and treats wildcards as text', async () => {
    expect(await names('zzzz')).toEqual([]);
    expect((await names('%')).length).toBe(16);
  });

  it('returns only the boards asked for by id', async () => {
    expect((await getBoards(anonClient(), { ids: [FLAT_TRACKER] })).map((b) => b.id)).toEqual([FLAT_TRACKER]);
    expect(await getBoards(anonClient(), { ids: [] })).toEqual([]);
  });

  it('still finds a rated board with more boards than one request can return', async () => {
    const admin = serviceClient();
    const { data: shaper } = await admin.from('shapers').insert({ name: 'Bulk Co', status: 'approved' }).select('id').single();
    const rows = Array.from({ length: 1200 }, (_, i) => ({ name: `Bulk ${i}`, shaper_id: shaper!.id, type: 'SHORT', status: 'approved' }));
    try {
      const { error } = await admin.from('boards').insert(rows);
      expect(error).toBeNull();
      const top = await getBoards(anonClient());
      expect(top.length).toBe(60);
      expect(top.some((b) => b.id === FLAT_TRACKER)).toBe(true);
      expect(await names('bulk 1199')).toEqual(['Bulk 1199']);
    } finally {
      await admin.from('boards').delete().eq('shaper_id', shaper!.id);
      await admin.from('shapers').delete().eq('id', shaper!.id);
    }
  });
});

describe('getBoard', () => {
  it('returns a single board with stats', async () => {
    const board = await getBoard(anonClient(), FLAT_TRACKER);
    expect(board?.name).toBe('FLAT TRACKER');
    expect(board?.rating).toBe(4.5);
    expect(board?.opinionCount).toBe(2);
  });

  it('returns null for an unknown id', async () => {
    const board = await getBoard(anonClient(), '20000000-0000-0000-0000-0000000000ff');
    expect(board).toBeNull();
  });
});
