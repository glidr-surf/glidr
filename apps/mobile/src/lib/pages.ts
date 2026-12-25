import { getBoardPage, getComparison, getFinPage, getShaper, getShapers, getSurferPage, type BoardPage, type Comparison, type FinPage, type Shaper, type SurferPage } from '@glidr/data';
import type { Source } from './load';
import { supabase } from './supabase';

export const boardPage = (id: string, reader?: string): Source<BoardPage | null> =>
  ({ key: `board/${id}/${reader}`, load: () => getBoardPage(supabase, id) });
export const finPage = (id: string, reader?: string): Source<FinPage | null> =>
  ({ key: `fin/${id}/${reader}`, load: () => getFinPage(supabase, id) });
export const surferPage = (id: string, reader?: string): Source<SurferPage | null> =>
  ({ key: `surfer/${id}/${reader}`, load: () => getSurferPage(supabase, id) });
export const comparison = (pair: string, reader?: string): Source<Comparison | null> => ({
  key: `compare/${pair}/${reader}`,
  load: async () => { const [left, right] = pair.split('-vs-'); return right ? getComparison(supabase, left, right) : null; },
});
export const shapers: Source<Shaper[]> = { key: 'shapers', load: () => getShapers(supabase), keeps: true };
export const shaper = (id: string): Source<Shaper | null> => ({ key: `shaper/${id}`, load: () => getShaper(supabase, id) });
