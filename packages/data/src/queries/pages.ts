import { badgesFor } from '../badges.ts';
import type { Client } from '../client.ts';
import type { Board, BoardFacts, BoardPage, ComparedBoard, Comparison, SurferPage, Video } from '../types.ts';
import { toBoard, type BoardRow } from './boards.ts';
import { toOpinion, type OpinionRow } from './opinions.ts';
import { toSurfer, type SurferRow } from './surfers.ts';

type FactsRow = Omit<BoardFacts, 'buyAgain'> & { buy_again: BoardFacts['buyAgain'] };
type SideRow = { board: BoardRow; facts: FactsRow; best: OpinionRow | null; my_rating: number | null; wins: ComparedBoard['wins'] };

const toFacts = ({ buy_again, ...facts }: FactsRow): BoardFacts => ({ ...facts, buyAgain: buy_again });

export async function getBoardPage(client: Client, boardId: string): Promise<BoardPage | null> {
  const page = await client.read<{ board: BoardRow; facts: FactsRow; opinions: OpinionRow[]; videos: Video[] } | null>('board_page', { p_board_id: boardId });
  return page && {
    board: toBoard(client, page.board),
    facts: toFacts(page.facts),
    opinions: page.opinions.map((row) => toOpinion(client, row)),
    videos: page.videos,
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
    surfer: SurferRow; is_followed: boolean; magic: number; upvotes: number; longest: number; rack: { board: BoardRow; opinion: OpinionRow }[];
  } | null>('surfer_page', { p_user_id: surferId });
  return page && {
    surfer: toSurfer(page.surfer),
    isFollowed: page.is_followed,
    magic: page.magic,
    badges: badgesFor({ opinions: page.rack.length, upvotes: page.upvotes, longest: page.longest }),
    rack: page.rack.map(({ board, opinion }) => ({ board: toBoard(client, board), opinion: toOpinion(client, opinion) })),
  };
}

export async function getNextBoards(client: Client): Promise<Board[]> {
  return (await client.read<BoardRow[]>('next_boards', {})).map((row) => toBoard(client, row));
}
