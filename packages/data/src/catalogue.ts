import type { Client } from './client.ts';
import type { BoardFilter, BoardRow, Measure, Sizes } from './queries/boards.ts';
import { toBoard } from './queries/boards.ts';
import { toFin, type FinFilter, type FinRow } from './queries/fins.ts';
import type { Board, Fin } from './types.ts';

export interface SavedCatalogue { version: string; boards: BoardRow[]; fins: FinRow[] }
export interface Scores {
  boards: Record<string, Pick<BoardRow, 'avg_rating' | 'opinion_count' | 'controversy'> & Partial<Pick<BoardRow, 'image_id' | 'image_path' | 'image_ink' | 'image_by' | 'image_by_name'>>>;
  fins: Record<string, Pick<FinRow, 'avg_rating' | 'opinion_count' | 'rider_count'>>;
}
export interface Catalogue { boards: Findable<Board>[]; fins: Findable<Fin>[] }
export type Findable<Thing> = Thing & { search: string };

const ACCENTS = 'áàâäãåāéèêëēíìîïīóòôöõōúùûüūñç-/';
const PLAIN = 'aaaaaaaeeeeeiiiiioooooouuuuunc  ';
const MEASURES: Measure[] = ['length', 'width', 'thickness', 'volume'];

const plain = (text: string): string => [...text.normalize('NFC').toLowerCase()]
  .map((letter) => { const at = ACCENTS.indexOf(letter); return at === -1 ? letter : PLAIN[at]; })
  .join('').replace(/[^a-z0-9 ]/g, '');

const findableAs = (first: string, second: string): string => `${plain(`${first} ${second}`)} ${plain(first + second).replaceAll(' ', '')}`;

type PendingListings = Pick<SavedCatalogue, 'boards' | 'fins'>;

export async function getCatalogue(client: Client, known?: string): Promise<{ news?: SavedCatalogue; scores: Scores; pending?: PendingListings }> {
  const { version, boards, fins, scores, pending } = await client.read<{ version: string; scores: Scores; pending?: PendingListings } & Partial<SavedCatalogue>>('shelf', { p_known: known, p_pending: 'true' });
  return { news: boards && fins && { version, boards, fins }, scores, pending };
}

export function openCatalogue(client: Client, { boards, fins }: SavedCatalogue, scores: Scores, pending?: PendingListings): Catalogue {
  if (pending?.boards.length) boards = boards.concat(pending.boards);
  if (pending?.fins.length) fins = fins.concat(pending.fins);
  return {
    boards: boards.map((row) => { const board = toBoard(client, { ...row, ...scores.boards[row.id] }); return { ...board, search: findableAs(board.name, board.shaper) }; })
      .sort((a, b) => b.opinionCount - a.opinionCount || b.rating - a.rating),
    fins: fins.map((row) => { const fin = toFin(client, { ...row, ...scores.fins[row.id] }); return { ...fin, search: findableAs(fin.maker, fin.name) }; })
      .sort((a, b) => b.opinionCount - a.opinionCount || b.riderCount - a.riderCount || b.rating - a.rating),
  };
}

const wordsOf = (search = ''): string[] => plain(search).split(' ').filter(Boolean);
const sixteenths = (value: number): number => Math.round(value * 16) / 16;

function fits({ stockSizes, length, width, thickness, volume }: Board, wanted: Sizes): boolean {
  const spans = MEASURES.flatMap((measure, place) => { const span = wanted[measure]; return span ? [{ place, ...span }] : []; });
  if (spans.length === 0) return true;
  const sizes = stockSizes?.length ? stockSizes : [[length, width, thickness, volume]];
  return sizes.some((size) => spans.every(({ place, from = -Infinity, to = Infinity }) => {
    const value = size[place];
    return value != null && sixteenths(value) >= from && sixteenths(value) <= to;
  }));
}

const BY = {
  talked: () => 0,
  rated: (a: Board, b: Board) => b.rating - a.rating || b.opinionCount - a.opinionCount,
  controversial: (a: Board, b: Board) => b.controversy - a.controversy || b.opinionCount - a.opinionCount,
};

export function searchBoards(boards: Findable<Board>[], { search, type, shaperId, sizes = {}, sort = 'talked' }: Pick<BoardFilter, 'search' | 'type' | 'shaperId' | 'sizes' | 'sort'>): Board[] {
  const words = wordsOf(search);
  const found = boards.filter((board) => (!type || board.type === type) && (!shaperId || board.shaperId === shaperId)
    && words.every((word) => board.search.includes(word)) && fits(board, sizes));
  return sort === 'talked' ? found : found.sort(BY[sort]);
}

export function searchFins(fins: Findable<Fin>[], { search, setup }: Pick<FinFilter, 'search' | 'setup'>): Fin[] {
  const words = wordsOf(search);
  return fins.filter((fin) => (!setup || fin.setups.includes(setup)) && words.every((word) => fin.search.includes(word)));
}
