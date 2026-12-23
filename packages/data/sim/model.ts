import type { Board, BoardType, LandingStats, Opinion, Shaper, User } from '../src/index.ts';

export interface SurferView {
  boards: (Pick<Board, 'name' | 'shaper' | 'type' | 'rating' | 'opinionCount' | 'buyAgainPercent'> & { photo?: string })[];
  shapers: Pick<Shaper, 'name' | 'boardCount' | 'opinionCount' | 'avgRating'>[];
  opinions: (Pick<Opinion, 'username' | 'text' | 'scores' | 'tags' | 'upvotes' | 'downvotes'> & { board: string; height?: string })[];
  profiles: ((Omit<User, 'id' | 'weight' | 'createdAt' | 'avatarUrl'> & { avatar?: string }) | null)[];
  landing: LandingStats;
}

export interface OpinionModel {
  text?: string;
  scores: Record<string, number>;
  tags: Record<string, string[]>;
  votes: Record<string, 1 | -1>;
}

export interface Model {
  surfers: Record<string, { username: string; height?: string; avatar?: string }>;
  shapers: Record<string, { name: string }>;
  boards: Record<string, { name: string; shaper: string; type: BoardType; photos: { by: string | null; file: string }[] }>;
  opinions: Record<string, Record<string, OpinionModel>>;
  follows: Record<string, true>;
}

export const EMPTY: Model = { surfers: {}, shapers: {}, boards: {}, opinions: {}, follows: {} };

export function forgetSurfer(model: Model, slot: string): void {
  delete model.surfers[slot];
  for (const board of Object.values(model.boards)) {
    for (const photo of board.photos) if (photo.by === slot) photo.by = null;
  }
  for (const byAuthor of Object.values(model.opinions)) {
    delete byAuthor[slot];
    for (const opinion of Object.values(byAuthor)) delete opinion.votes[slot];
  }
  for (const pair of Object.keys(model.follows)) if (pair.split('>').includes(slot)) delete model.follows[pair];
}

export function whatSurfersShouldSee(model: Model, slots: string[]): SurferView {
  const ratingsOf = (board: string) => Object.values(model.opinions[board] ?? {}).map((o) => o.scores.overall_rating);
  const tenths = (values: number[]) =>
    values.length ? Math.round((values.reduce((a, b) => a + b, 0) * 10) / values.length) : 0;
  const all = Object.entries(model.opinions).flatMap(([board, byAuthor]) =>
    Object.entries(byAuthor).map(([author, opinion]) => ({ board, author, ...opinion })),
  );

  return {
    boards: Object.entries(model.boards).map(([key, board]) => {
      const opinions = Object.values(model.opinions[key] ?? {});
      const again = opinions.filter((o) => o.scores.buy_again === 1).length;
      return {
        name: board.name,
        shaper: model.shapers[board.shaper].name,
        type: board.type,
        photo: board.photos[0]?.file,
        rating: tenths(ratingsOf(key)) / 10,
        opinionCount: opinions.length,
        buyAgainPercent: opinions.length ? Math.round((100 * again) / opinions.length) : 0,
      };
    }).sort((a, b) => (a.name < b.name ? -1 : 1)),
    shapers: Object.entries(model.shapers).map(([key, { name }]) => {
      const boards = Object.keys(model.boards).filter((b) => model.boards[b].shaper === key);
      const rated = boards.map((b) => tenths(ratingsOf(b))).filter((t) => t > 0);
      return {
        name,
        boardCount: boards.length,
        opinionCount: boards.reduce((n, b) => n + ratingsOf(b).length, 0),
        avgRating: rated.length ? Math.round(rated.reduce((a, b) => a + b, 0) / rated.length) / 10 : 0,
      };
    }).sort((a, b) => (a.name < b.name ? -1 : 1)),
    opinions: all.map(({ board, author, text, scores, tags, votes }) => ({
      board: model.boards[board].name,
      username: model.surfers[author].username,
      height: model.surfers[author].height,
      text,
      scores,
      tags,
      upvotes: Object.values(votes).filter((v) => v === 1).length,
      downvotes: Object.values(votes).filter((v) => v === -1).length,
    })).sort((a, b) => (a.board + a.username < b.board + b.username ? -1 : 1)),
    profiles: slots.map((slot) => {
      const surfer = model.surfers[slot];
      if (!surfer) return null;
      const mine = all.filter((o) => o.author === slot);
      return {
        username: surfer.username,
        height: surfer.height,
        avatar: surfer.avatar,
        opinionCount: mine.length,
        magicBoardCount: mine.filter((o) => o.scores.overall_rating === 5).length,
        followersCount: Object.keys(model.follows).filter((pair) => pair.endsWith(`>${slot}`)).length,
        followingCount: Object.keys(model.follows).filter((pair) => pair.startsWith(`${slot}>`)).length,
      };
    }),
    landing: {
      totalOpinions: all.length,
      totalShapers: Object.keys(model.shapers).length,
      magicBoards: new Set(all.filter((o) => o.scores.overall_rating === 5).map((o) => o.board)).size,
    },
  };
}
