import type { Angle, Board, BoardType, Fin, FinOpinion, Measure, Opinion, Owned, Ride, Shaper, Sizes, StockSize } from '../src/index.ts';

type SeenOpinion = Pick<Opinion, 'username' | 'height' | 'weight' | 'text' | 'scores' | 'tags' | 'votes' | 'owned'> & { board: string; photo?: string };

export interface SeenSurfer {
  username: string;
  height?: string;
  weight?: string;
  magic: number;
  quiver: string[];
  ownQuiver: string[];
  ownHeight?: string;
  ownWeight?: string;
  shareSize: boolean;
  blocked: string[];
  wishlist: string[];
  reads: string[];
}

type SeenFin = Pick<Fin, 'maker' | 'name' | 'rating' | 'opinionCount' | 'riderCount'> & { opinions: (Pick<FinOpinion, 'username' | 'rating' | 'text'>)[]; boards: string[] };

export interface SurferView {
  fins: SeenFin[];
  boards: (Pick<Board, 'name' | 'shaper' | 'type' | 'rating' | 'opinionCount' | 'buyAgainPercent'> & { photo?: string; photoBy?: string })[];
  shapers: Pick<Shaper, 'name' | 'boardCount' | 'opinionCount' | 'avgRating'>[];
  opinions: SeenOpinion[];
  surfers: (SeenSurfer | null)[];
}

export interface OpinionModel {
  text?: string;
  scores: Record<string, number>;
  tags: Record<string, string[]>;
  votes: Record<string, 1 | -1>;
  owned: Owned;
  since: number;
}

export interface Model {
  surfers: Record<string, { username: string; height?: string; weight?: string; shareSize?: boolean }>;
  shapers: Record<string, { name: string }>;
  boards: Record<string, { name: string; shaper: string; type: BoardType; photos: { by: string; file: string }[]; shaperPhotos: Partial<Record<Angle | 'deck', string>>; videos: string[]; sizes: StockSize[]; constructions?: string[] }>;
  opinions: Record<string, Record<string, OpinionModel>>;
  follows: Record<string, true>;
  blocks: Record<string, true>;
  reports: Record<string, string>;
  pending: Record<string, { kind: 'board' | 'fin'; name: string; key: string; rating?: { stars: number; since: number } }>;
  wishes: Record<string, true>;
  fins: Record<string, { maker: string; name: string }>;
  finOpinions: Record<string, Record<string, { rating: number; text?: string }>>;
}

export const EMPTY: Model = { surfers: {}, shapers: {}, boards: {}, opinions: {}, follows: {}, blocks: {}, reports: {}, pending: {}, wishes: {}, fins: {}, finOpinions: {} };

export function editedTags(previous: Opinion['tags'] = {}, changes: Opinion['tags'], keepRest: boolean): Opinion['tags'] {
  const tags = keepRest ? { ...previous } : Object.fromEntries(Object.entries(previous).filter(([key]) => key === 'fin' || key === 'construction'));
  for (const [key, values] of Object.entries(changes)) {
    if (values.length) tags[key] = values;
    else if (!keepRest) delete tags[key];
  }
  return tags;
}

export function reviewSuggestion(m: Model, slot: string, approve: boolean): Model {
  const { kind, name, key, rating } = m.pending[slot];
  delete m.pending[slot];
  if (approve && kind === 'board') {
    m.shapers.workshop ??= { name: 'Workshop' };
    m.boards[key] = { name, shaper: 'workshop', type: 'FISH', photos: [], shaperPhotos: {}, videos: [], sizes: [] };
    if (rating) m.opinions[key] = { [slot]: { owned: 'before', scores: { overall_rating: rating.stars, buy_again: 1 }, tags: {}, votes: {}, since: rating.since } };
  } else if (approve) {
    m.fins[key] = { name, maker: 'Workshop' };
    if (rating) m.finOpinions[key] = { [slot]: { rating: rating.stars } };
  }
  return m;
}

export function forgetSurfer(model: Model, slot: string): void {
  delete model.surfers[slot];
  delete model.pending[slot];
  forgetPhotos(model, slot);
  for (const byAuthor of Object.values(model.opinions)) {
    delete byAuthor[slot];
    for (const opinion of Object.values(byAuthor)) delete opinion.votes[slot];
  }
  for (const byAuthor of Object.values(model.finOpinions)) delete byAuthor[slot];
  for (const wished of Object.keys(model.wishes)) if (wished.startsWith(`${slot}>`)) delete model.wishes[wished];
  for (const pairs of [model.follows, model.blocks, model.reports]) {
    for (const pair of Object.keys(pairs)) if (pair.split('>').includes(slot)) delete pairs[pair];
  }
}

export function forgetPhotos(model: Model, slot: string, board?: string): Model {
  for (const [key, { photos }] of Object.entries(model.boards)) {
    if (!board || board === key) model.boards[key].photos = photos.filter(({ by }) => by !== slot);
  }
  return model;
}

const tally = (votes: Record<string, number>): number => Object.values(votes).reduce((sum, vote) => sum + vote, 0);

function pounds({ height = '', weight = '' }: { height?: string; weight?: string }): number {
  return parseFloat(weight) * (/cm|kg/i.test(height + weight) || parseFloat(height) > 100 ? 2.205 : 1);
}

function readerOf(model: Model, reader: string, author: string) {
  return {
    isMine: author === reader,
    isMySize: author !== reader && Boolean(model.surfers[author].shareSize) && Math.abs(pounds(model.surfers[author]) - pounds(model.surfers[reader])) <= 10,
    isFollowed: Boolean(model.follows[`${reader}>${author}`]),
  };
}

export function describeReading(board: string, author: string, seen: Pick<Opinion, 'myVote' | 'isMine' | 'isMySize' | 'isFollowed'>): string {
  return [board, author, `voted ${seen.myVote}`, seen.isMine && 'mine', seen.isMySize && 'my size', seen.isFollowed && 'followed'].filter(Boolean).join(', ');
}

function reading(model: Model, reader: string, { board, author, votes }: { board: string; author: string; votes: Record<string, 1 | -1> }): string {
  return describeReading(board, author, { myVote: votes[reader] ?? 0, ...readerOf(model, reader, author) });
}

export function ranksInOrder(model: Model, reader: string, board: string, authors: string[]): boolean {
  const rank = (author: string) => {
    const { isMine, isMySize, isFollowed } = readerOf(model, reader, author);
    return [Number(isMine), Number(isMySize), Number(isFollowed), tally(model.opinions[board][author].votes)];
  };
  return authors.every((author, index) => {
    if (index === 0) return true;
    const [before, after] = [rank(authors[index - 1]), rank(author)];
    const first = before.findIndex((value, place) => value !== after[place]);
    return first === -1 || before[first] > after[first];
  });
}

export function photoOf(model: Model, board: string): { file: string; by?: string } | undefined {
  const { shaperPhotos: { deck }, photos } = model.boards[board];
  return deck ? { file: deck } : photos[0];
}

export function favouriteFinsOf(model: Model, board: string, reader: string): { fin: string; surfers: number }[] {
  const opinions = Object.entries(model.opinions[board] ?? {}).filter(([author]) => !model.blocks[`${reader}>${author}`]).map(([, opinion]) => opinion);
  return Object.entries(model.fins).flatMap(([key, fin]) => {
    const ratings = opinions.filter(({ tags }) => tags.fin?.[0] === key).map(({ scores }) => scores.overall_rating);
    return ratings.length ? [{ ...fin, surfers: ratings.length, rating: ratings.reduce((sum, rating) => sum + rating, 0) / ratings.length }] : [];
  })
    .sort((a, b) => b.surfers - a.surfers || b.rating - a.rating || (a.maker + a.name < b.maker + b.name ? -1 : 1))
    .slice(0, 3)
    .map(({ maker, name, surfers }) => ({ fin: `${maker} ${name}`, surfers }));
}

const MEASURES: Measure[] = ['length', 'width', 'thickness', 'volume'];

export function boardsOfSize(model: Model, wanted: Sizes): string[] {
  const fits = (size: StockSize) => MEASURES.every((measure, place) => {
    const { from = -Infinity, to = Infinity } = wanted[measure] ?? {};
    const value = size[place];
    return !wanted[measure] || (value != null && Math.round(value * 16) / 16 >= from && Math.round(value * 16) / 16 <= to);
  });
  return Object.keys(model.boards).filter((key) => {
    const { sizes } = model.boards[key];
    return sizes.length ? sizes.some(fits) : Object.keys(wanted).length === 0;
  });
}

export function controversyOf(model: Model, board: string): number {
  const ratings = Object.values(model.opinions[board] ?? {}).map(({ scores }) => scores.overall_rating);
  if (ratings.length === 0) return 0;
  const mean = ratings.reduce((sum, rating) => sum + rating, 0) / ratings.length;
  const spread = Math.sqrt(ratings.reduce((sum, rating) => sum + (rating - mean) ** 2, 0) / ratings.length);
  return (spread * ratings.length) / (ratings.length + 2);
}

export function latestIn(model: Model, count: number): { board: string; author: string }[] {
  return Object.entries(model.opinions)
    .flatMap(([board, byAuthor]) => {
      const [newest] = Object.entries(byAuthor).sort(([, a], [, b]) => b.since - a.since);
      return newest ? [{ board, author: newest[0], since: newest[1].since }] : [];
    })
    .sort((a, b) => b.since - a.since)
    .slice(0, count)
    .map(({ board, author }) => ({ board, author }));
}

export function votesForBest(model: Model, board: string): number | undefined {
  const quotable = Object.values(model.opinions[board] ?? {}).filter(({ text }) => text).map(({ votes }) => tally(votes));
  return quotable.length ? Math.max(...quotable) : undefined;
}

export function winsOf(model: Model, board: string, rival: string): { wins: Ride[]; isCallable: boolean } {
  const scores = (key: string, ride: Ride) => Object.values(model.opinions[key] ?? {}).flatMap((opinion) => opinion.scores[ride] ?? []);
  const mean = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;
  const rides = (['manoeuvrability', 'paddle_power', 'speed'] as const).filter((ride) => scores(board, ride).length > 1 && scores(rival, ride).length > 1);
  return {
    wins: rides.filter((ride) => Math.round((mean(scores(board, ride)) - mean(scores(rival, ride))) * 100) >= 75),
    isCallable: rides.length > 0,
  };
}

export function whatSurfersShouldSee(model: Model, slots: string[]): SurferView {
  const ratingsOf = (board: string) => Object.values(model.opinions[board] ?? {}).map((o) => o.scores.overall_rating);
  const tenths = (values: number[]) =>
    values.length ? Math.round((values.reduce((a, b) => a + b, 0) * 10) / values.length) : 0;
  const all = Object.entries(model.opinions).flatMap(([board, byAuthor]) =>
    Object.entries(byAuthor).map(([author, opinion]) => ({ board, author, ...opinion })),
  );

  return {
    fins: Object.entries(model.fins).map(([key, { maker, name }]) => {
      const opinions = Object.entries(model.finOpinions[key] ?? {});
      const riders = all.filter(({ tags }) => tags.fin?.[0] === key);
      return {
        maker,
        name,
        rating: tenths(opinions.map(([, { rating }]) => rating)) / 10,
        opinionCount: opinions.length,
        riderCount: riders.length,
        opinions: opinions.map(([slot, { rating, text }]) => ({ username: model.surfers[slot].username, rating, text })).sort((a, b) => (a.username < b.username ? -1 : 1)),
        boards: [...new Set(riders.map(({ board }) => model.boards[board].name))].sort(),
      };
    }).sort((a, b) => (a.maker + a.name < b.maker + b.name ? -1 : 1)),
    boards: Object.entries(model.boards).map(([key, board]) => {
      const opinions = Object.values(model.opinions[key] ?? {});
      const photo = photoOf(model, key);
      const again = opinions.filter((o) => o.scores.buy_again === 1).length;
      return {
        name: board.name,
        shaper: model.shapers[board.shaper].name,
        type: board.type,
        photo: photo?.file,
        photoBy: photo?.by && model.surfers[photo.by].username,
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
      height: model.surfers[author].shareSize ? model.surfers[author].height : undefined,
      weight: model.surfers[author].shareSize ? model.surfers[author].weight : undefined,
      text,
      scores,
      tags,
      photo: model.boards[board].photos.find(({ by }) => by === author)?.file,
      votes: tally(votes),
      owned: 'never' as const,
    })).sort((a, b) => (a.board + a.username < b.board + b.username ? -1 : 1)),
    surfers: slots.map((slot) => {
      const surfer = model.surfers[slot];
      if (!surfer) return null;
      const mine = all.filter((o) => o.author === slot);
      const pending = model.pending[slot];
      const privateBoard = pending?.kind === 'board' && pending.rating ? [pending.key] : [];
      return {
        username: surfer.username,
        height: surfer.shareSize ? surfer.height : undefined,
        weight: surfer.shareSize ? surfer.weight : undefined,
        ownHeight: surfer.height,
        ownWeight: surfer.weight,
        shareSize: Boolean(surfer.shareSize),
        blocked: slots.filter((other) => model.blocks[`${slot}>${other}`]).sort(),
        ownQuiver: [...mine.map(({ board, owned }) => `${board}:${owned}`), ...privateBoard.map((key) => `${key}:before`)].sort(),
        magic: mine.filter((o) => o.scores.overall_rating === 5).length,
        quiver: mine.map(({ board }) => model.boards[board].name).sort(),
        wishlist: Object.keys(model.wishes).filter((wished) => wished.startsWith(`${slot}>`)).map((wished) => model.boards[wished.slice(slot.length + 1)].name).sort(),
        reads: [
          ...all.filter(({ author }) => !model.blocks[`${slot}>${author}`]).map(({ board, author, votes }) => reading(model, slot, { board, author, votes })),
          ...privateBoard.map((board) => reading(model, slot, { board, author: slot, votes: {} })),
        ].sort(),
      };
    }),
  };
}
