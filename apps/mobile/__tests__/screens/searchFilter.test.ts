import { filterShapers } from '../../src/utils/searchFilter';
import type { Shaper } from '../../src/types';

const shapers = [
  { id: 's1', name: 'Pyzel', location: 'Hawaii' },
] as Shaper[];

describe('filterShapers', () => {
  it('matches by name or location, case-insensitive', () => {
    expect(filterShapers(shapers, 'PYZ ').map((s) => s.id)).toEqual(['s1']);
    expect(filterShapers(shapers, 'hawaii').map((s) => s.id)).toEqual(['s1']);
  });

  it('returns nothing for an empty query', () => {
    expect(filterShapers(shapers, ' ')).toEqual([]);
  });
});
