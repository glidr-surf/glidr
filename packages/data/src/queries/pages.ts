import { badgesFor } from '../badges.ts';
import type { Client } from '../client.ts';
import type { Angle, Board, BoardFacts, BoardPage, ComparedBoard, Comparison, HomePage, SurferPage, Video } from '../types.ts';
import { toBoard, type BoardRow } from './boards.ts';
import { toFin, type FinRow } from './fins.ts';
import { toOpinion, type OpinionRow } from './opinions.ts';
import { toSurfer, type SurferRow } from './surfers.ts';

type FactsRow = Omit<BoardFacts, 'buyAgain'> & { buy_again: BoardFacts['buyAgain'] };
type SideRow = { board: BoardRow; facts: FactsRow; best: OpinionRow | null; my_rating: number | null; wins: ComparedBoard['wins'] };

const toFacts = ({ buy_again, ...facts }: FactsRow): BoardFacts => ({ ...facts, buyAgain: buy_again });

export async function getBoardPage(client: Client, boardId: string): Promise<BoardPage | null> {
  const page = await client.read<{
    board: BoardRow; angles: Partial<Record<Angle, { id: string; path: string }>>; facts: FactsRow;
    favourite_fins: (FinRow & { surfers: number })[]; opinions: OpinionRow[]; videos: Video[]; is_wished: boolean;
  } | null>('board_page', { p_board_id: boardId });
  return page && {
    board: toBoard(client, page.board),
    angles: Object.fromEntries(Object.entries(page.angles).map(([angle, { id, path }]) => [angle, `${client.fileUrl(path)}?v=${id}`])),
    facts: toFacts(page.facts),
    favouriteFins: page.favourite_fins.map((row) => ({ ...toFin(client, row), surfers: row.surfers })),
    opinions: page.opinions.map((row) => toOpinion(client, row)),
    videos: page.videos,
    isWished: page.is_wished,
  };
}

export async function getHomePage(client: Client, seed: string): Promise<HomePage> {
  const { highlights, picks, latest } = await client.read<{
    highlights: { board: BoardRow; best: OpinionRow | null }[]; picks: BoardRow[]; latest: { board: BoardRow; opinion: OpinionRow }[];
  }>('home_page', { p_seed: seed });
  return {
    highlights: highlights.map(({ board, best }) => ({ board: toBoard(client, board), best: best ? toOpinion(client, best) : undefined })),
    picks: picks.map((row) => toBoard(client, row)),
    latest: latest.map(({ board, opinion }) => ({ board: toBoard(client, board), opinion: toOpinion(client, opinion) })),
  };
}

export async function getComparison(client: Client, left: string, right: string): Promise<Comparison | null> {
  const page = await client.read<{
    sides: [SideRow, SideRow];
    is_callable: boolean;
    averages: Comparison['averages'];
    ridden_both: (Omit<SurferRow, 'id'> & { user_id: string; ratings: [number, number] })[];
    same_litres: Comparison['sameLitres'] | null;
  } | null>('compare_page', { p_left: left, p_right: right });
  if (!page) return null;

  const [one, other] = page.sides.map((side): ComparedBoard => ({
    board: toBoard(client, side.board),
    facts: toFacts(side.facts),
    best: side.best ? toOpinion(client, side.best) : undefined,
    myRating: side.my_rating ?? undefined,
    wins: side.wins,
  }));
  return {
    sides: [one, other],
    isCallable: page.is_callable,
    averages: page.averages,
    riddenBoth: page.ridden_both.map(({ user_id, username, height, weight, ratings }) =>
      ({ userId: user_id, username, height: height || undefined, weight: weight || undefined, ratings })),
    sameLitres: page.same_litres ?? undefined,
  };
}

export async function getSurferPage(client: Client, surferId: string): Promise<SurferPage | null> {
  const page = await client.read<{
    surfer: SurferRow; is_followed: boolean; magic: number; upvotes: number; longest: number; rack: { board: BoardRow; opinion: OpinionRow }[]; wishlist: BoardRow[];
  } | null>('surfer_page', { p_user_id: surferId });
  return page && {
    surfer: toSurfer(page.surfer),
    isFollowed: page.is_followed,
    magic: page.magic,
    badges: badgesFor({ opinions: page.rack.length, upvotes: page.upvotes, longest: page.longest }),
    quiver: page.rack.map(({ board, opinion }) => ({ board: toBoard(client, board), opinion: toOpinion(client, opinion) })),
    wishlist: page.wishlist.map((row) => toBoard(client, row)),
  };
}

export async function getNextBoards(client: Client): Promise<Board[]> {
  return (await client.read<BoardRow[]>('next_boards', {})).map((row) => toBoard(client, row));
}
