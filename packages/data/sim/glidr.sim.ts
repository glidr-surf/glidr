import { isDeepStrictEqual } from 'node:util';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { savePicture, type Picture } from '../scripts/shared.ts';
import {
  addBoard, addFin, getCatalogue, openCatalogue, searchBoards, searchFins, deleteAccount, deleteFinOpinion, deleteOpinion, follow, getBoardPage, getBoards, getComparison, getFinPage, getFins, getHomePage, getOpinions, getShapers, getSurferPage, join,
  getBlocked, rateFin, removePhoto, reportContent, savePhoto, setBlocked, setOwned, submitOpinion, unfollow, unwish, updateSurfer, voteOnOpinion, wish,
  type Angle, type Board, type BoardType, type Client, type Owned, type SavedCatalogue, type Sizes, type StockSize,
} from '../src/index.ts';
import { boardsOfSize, controversyOf, describeReading, editedTags, EMPTY, favouriteFinsOf, forgetPhotos, forgetSurfer, latestIn, photoOf, ranksInOrder, reviewSuggestion, votesForBest, whatSurfersShouldSee, winsOf, type Model, type SurferView } from './model.ts';
import { misspell, pickFrom, randomFrom, SEEDS } from './random.ts';
import { World } from './world.ts';
import { rehearseAccount, verifyListing } from './account-journey.ts';

const STEPS = Number(process.env.STEPS ?? 60);
const SLOTS = ['a', 'b', 'c', 'd'];
const LATEST = 6;
const HIGHLIGHTS = 4;
const STOCK: StockSize[] = [[66, 20, 2.5, 30], [70, 20.25, 2.63, 33.8], [74, 21, 2.63, null], [110, 23, 3, 70]];
const WANTED: Sizes[] = [
  {}, { length: { from: 66, to: 70 } }, { length: { from: 72 } }, { volume: { to: 33.5 } }, { thickness: { from: 2.5, to: 2.625 } },
  { length: { to: 66 }, volume: { from: 32 } }, { width: { from: 21 }, volume: { from: 60 } },
];
const GIVEN_NAME = /^[A-Z][A-Za-z]+_\d+$/;

interface Step {
  name: string;
  run: () => Promise<unknown>;
  apply: (model: Model) => Model | null;
  stateIfInterrupted?: (model: Model) => Model;
  refusedSilently?: boolean;
}

let world: World;
beforeAll(async () => { world = await World.start(); });
afterAll(() => world?.stop());

it('keeps pending listings, personal data and moderation decisions scoped to their readers', async () => {
  await world.reset();
  await rehearseAccount(() => world.login(), world.anon, world.catalogue, async (id) => {
    const path = `${id}/old.png`;
    const bytes = 'legacy original';
    await world.catalogue.request(`/storage/v1/object/board-images/${path}`, { method: 'POST', headers: { 'content-type': 'image/png' }, body: bytes });
    await world.catalogue.request(`/rest/v1/objects?bucket_id=eq.board-images&name=eq.${encodeURIComponent(path)}`, {
      method: 'PATCH', headers: { 'content-profile': 'storage', 'content-type': 'application/json' }, body: JSON.stringify({ owner: id, owner_id: null }),
    });
    return { path, bytes };
  });
});

it.each(SEEDS)('seed %i', async (seed) => {
  await world.reset();
  const random = randomFrom(seed);
  const people: Record<string, { id: string; client: Client } | undefined> = {};
  const boardIds: Record<string, string> = {};
  const finIds: Record<string, string> = {};
  const history: string[] = [];
  let model = EMPTY;
  let shelf: SavedCatalogue | undefined;

  const pick = pickFrom(random);
  const recase = (name: string) => pick([name, name.toUpperCase(), name.toLowerCase()]);

  const photoIn = async (url?: string) => url && (await world.download(url));

  const finFor = (id: string) => Object.keys(finIds).find((key) => finIds[key] === id)!;

  async function whatSurfersSee(): Promise<SurferView> {
    const boards = await getBoards(world.anon);
    const nameOf = new Map(boards.map((b) => [b.id, b.name]));
    for (const [key, id] of Object.entries(boardIds)) if (!nameOf.has(id)) nameOf.set(id, key);
    const opinions = await getOpinions(world.anon);
    const slotOf = (id: string) => SLOTS.find((slot) => people[slot]?.id === id)!;
    const nameFor = ({ id, username }: { id: string; username: string }) => (GIVEN_NAME.test(username) ? `new ${slotOf(id)}` : username);
    const byName = (a: { name: string }, b: { name: string }) => (a.name < b.name ? -1 : 1);
    const fins = await Promise.all((await getFins(world.anon)).map(async ({ id, maker, name, rating, opinionCount, riderCount }) => {
      const page = (await getFinPage(world.anon, id))!;
      return {
        maker, name, rating, opinionCount, riderCount,
        opinions: page.opinions.map((said) => ({ username: nameFor({ id: said.userId, username: said.username }), rating: said.rating, text: said.text }))
          .sort((a, b) => (a.username < b.username ? -1 : 1)),
        boards: page.boards.map((board) => board.name).sort(),
      };
    }));
    return {
      fins: fins.sort((a, b) => (a.maker + a.name < b.maker + b.name ? -1 : 1)),
      boards: (await Promise.all(boards.map(async ({ name, shaper, type, photo, rating, opinionCount, buyAgainPercent }) =>
        ({ name, shaper, type, photo: await photoIn(photo?.url), photoBy: photo?.by && nameFor(photo.by), rating, opinionCount, buyAgainPercent })))).sort(byName),
      shapers: (await getShapers(world.anon)).map(({ name, boardCount, opinionCount, avgRating }) =>
        ({ name, boardCount, opinionCount, avgRating })).sort(byName),
      opinions: (await Promise.all(opinions.map(async ({ boardId, userId, username, height, weight, text, photo, scores, tags, votes, owned }) => ({
        board: nameOf.get(boardId)!, username: nameFor({ id: userId, username }), height, weight, text, photo: await photoIn(photo?.url), scores, tags: { ...tags, ...(tags.fin && { fin: tags.fin.map(finFor) }) }, votes, owned,
      })))).sort((a, b) => (a.board + a.username < b.board + b.username ? -1 : 1)),
      surfers: await Promise.all(SLOTS.map(async (slot) => {
        const person = people[slot];
        const page = person && (await getSurferPage(world.anon, person.id));
        if (!page) return null;
        const read = await getOpinions(person.client);
        const mine = (await getSurferPage(person.client, person.id))!;
        expect(page.wishlist, 'A stranger sees a wishlist').toEqual([]);
        return {
          username: nameFor(page.surfer), height: page.surfer.height, weight: page.surfer.weight, magic: page.magic,
          quiver: page.quiver.map(({ board }) => board.name).sort(),
          ownHeight: mine.surfer.height, ownWeight: mine.surfer.weight, shareSize: Boolean(mine.surfer.shareSize),
          ownQuiver: mine.quiver.map(({ board, opinion }) => `${board.name.toLowerCase()}:${opinion.owned}`).sort(),
          blocked: (await getBlocked(person.client)).map(({ id }) => slotOf(id)).sort(),
          wishlist: mine.wishlist.map(({ name }) => name).sort(),
          reads: read.map((opinion) => describeReading(nameOf.get(opinion.boardId)!.toLowerCase(), slotOf(opinion.userId), opinion)).sort(),
        };
      })),
    };
  }

  function anglesOf(board: string): Partial<Record<Angle, string>> {
    const { deck: _deck, ...angles } = model.boards[board].shaperPhotos;
    return angles;
  }

  async function checkHome(story: () => string): Promise<void> {
    const keyOf = (id: string) => Object.keys(boardIds).find((key) => boardIds[key] === id)!;
    const typesOf = (keys: string[]) => [...new Set(keys.map((key) => model.boards[key].type))].sort();
    const pictured = Object.keys(model.boards).filter((key) => photoOf(model, key));
    const { highlights, picks, latest } = await getHomePage(world.anon, String(random()));
    const top = highlights.map(({ board }) => keyOf(board.id));
    const rated = pictured.filter((key) => Object.keys(model.opinions[key] ?? {}).length > 0).length;
    const rest = pictured.filter((key) => !top.includes(key));
    const picked = picks.map(({ id }) => keyOf(id));

    expect(pictured, `A highlight has no picture:${story()}`).toEqual(expect.arrayContaining(top));
    expect(new Set(top).size, `Wrong number of highlights:${story()}`).toBe(Math.min(HIGHLIGHTS, rated) + Math.min(HIGHLIGHTS, pictured.length - rated));
    expect(highlights[0]?.board.opinionCount ?? 0, `Home leads with a board nobody has rated:${story()}`)[rated ? 'toBeGreaterThan' : 'toBe'](0);
    expect(highlights.length, `A board is highlighted twice:${story()}`).toBe(new Set(top).size);
    expect(highlights.map(({ best }) => best?.votes), `A highlight quotes the wrong surfer:${story()}`).toEqual(top.map((key) => votesForBest(model, key)));
    expect(rest, `Home picks a board twice or without a picture:${story()}`).toEqual(expect.arrayContaining(picked));
    expect(picks.map(({ type }) => type).sort(), `Home doesn't pick one of each type:${story()}`).toEqual(typesOf(rest));
    expect(latest.map(({ board, opinion }) => ({ board: keyOf(board.id), author: SLOTS.find((slot) => people[slot]?.id === opinion.userId) })), `Home has the wrong latest opinions:${story()}`)
      .toEqual(latestIn(model, LATEST));
  }

  async function checkPages(story: () => string): Promise<void> {
    const [board, rival] = [pick(Object.keys(model.boards)), pick(Object.keys(model.boards))];
    const slotOf = (id: string) => SLOTS.find((slot) => people[slot]?.id === id)!;
    for (const reader of Object.keys(model.surfers)) {
      const page = await getBoardPage(people[reader]!.client, boardIds[board]);
      const authors = page!.opinions.map(({ userId }) => slotOf(userId));
      expect(page!.board.constructions, `Wrong stock constructions for ${board}:${story()}`).toEqual(model.boards[board].constructions);
      expect(page!.isWished, `${reader}'s bookmark on ${board} is wrong:${story()}`).toBe(Boolean(model.wishes[`${reader}>${board}`]));
      expect([...authors].sort(), `A board page misses opinions:${story()}`).toEqual(Object.keys(model.opinions[board] ?? {}).filter((author) => !model.blocks[`${reader}>${author}`]).sort());
      expect(ranksInOrder(model, reader, board, authors), `${reader} sees ${board} in the wrong order, ${authors}:${story()}`).toBe(true);
      expect(page!.videos.map(({ youtube }) => youtube), `A board page shows the wrong videos:${story()}`).toEqual([...model.boards[board].videos].sort());
      expect(page!.favouriteFins.map(({ maker, name, surfers }) => ({ fin: `${maker} ${name}`, surfers })), `${board} has the wrong favourite fins:${story()}`)
        .toEqual(favouriteFinsOf(model, board, reader));
      expect(page!.opinions.map(({ fin }) => fin && finFor(fin.id)), `An opinion names the wrong fin:${story()}`)
        .toEqual(authors.map((author) => model.opinions[board][author].tags.fin?.[0]));
      const angles = await Promise.all(Object.entries(page!.angles).map(async ([angle, url]) => [angle, await world.download(url)]));
      expect(Object.fromEntries(angles), `${board} shows the wrong bottom or side:${story()}`).toEqual(anglesOf(board));
    }

    const comparison = await getComparison(world.anon, boardIds[board], boardIds[rival]);
    if (board === rival) return expect(comparison).toBeNull();
    const [one, other] = [winsOf(model, board, rival), winsOf(model, rival, board)];
    expect({ left: comparison!.sides[0].wins, right: comparison!.sides[1].wins, isCallable: comparison!.isCallable }, `${board} vs ${rival} is wrong:${story()}`)
      .toEqual({ left: one.wins, right: other.wins, isCallable: one.isCallable });
    expect(comparison!.sides.map((side) => side.board.name)).toEqual([model.boards[board].name, model.boards[rival].name]);
    expect(comparison!.riddenBoth.map(({ userId }) => slotOf(userId)).sort())
      .toEqual(Object.keys(model.opinions[board] ?? {}).filter((author) => model.opinions[rival]?.[author]).sort());
  }

  async function checkCatalogue(story: () => string): Promise<void> {
    const { news, scores } = await getCatalogue(world.anon, shelf?.version);
    shelf = news ?? shelf!;
    expect((await getCatalogue(world.anon, shelf.version)).news, `An unchanged catalogue was sent again:${story()}`).toBeUndefined();
    const { boards, fins } = openCatalogue(world.anon, shelf, scores);
    const names = (found: { name: string }[]) => found.map(({ name }) => name).sort();
    const shown = (found: Board[]) => found.map(({ name, shaper, type, photo, stockSizes, constructions }) => ({ name, shaper, type, photo, stockSizes, constructions })).sort((a, b) => (a.name < b.name ? -1 : 1));
    expect(shown(boards), `The phone's list shows boards differently from the server:${story()}`).toEqual(shown(await getBoards(world.anon)));
    const pictured = (found: { name: string; photo?: string }[]) => found.map(({ name, photo }) => `${name} ${photo}`).sort();
    expect(pictured(fins), `The phone's list shows fins differently from the server:${story()}`).toEqual(pictured(await getFins(world.anon)));
    const older = await world.anon.read<Omit<SavedCatalogue, 'version'>>('catalogue', {});
    const rated = (rows: { id: string; opinion_count: number; avg_rating?: number | null }[]) => rows.map(({ id, opinion_count, avg_rating }) => [id, opinion_count, avg_rating ?? 0]).sort();
    expect(rated(older.boards), `Older apps get different ratings:${story()}`).toEqual(boards.map(({ id, opinionCount, rating }) => [id, opinionCount, rating]).sort());
    const sizes = pick(WANTED);
    const sort = pick(['talked', 'rated', 'controversial'] as const);
    const type = pick<BoardType | undefined>([undefined, 'FISH', 'LOG']);
    const search = pick([undefined, 'lost', 'PYZEL fish', 'christensonlog', 'fi']);
    const [here, there] = [searchBoards(boards, { sizes, sort, type, search }), await getBoards(world.anon, { sizes, sort, type, search })];
    if (here.length > 0 || !search) {
      expect(names(here), `The phone and the server find different boards for ${JSON.stringify({ sizes, type, search })}:${story()}`).toEqual(names(there));
      const rank = ({ rating, opinionCount, controversy }: typeof here[number]) => (sort === 'talked' ? [opinionCount, rating] : [sort === 'rated' ? rating : controversy, opinionCount]);
      expect(here.map(rank), `The phone and the server sort by ${sort} differently:${story()}`).toEqual(there.map(rank));
    }
    const wanted = pick([undefined, 'fcs', 'futures KEEL', 'perf']);
    const found = searchFins(fins, { search: wanted });
    if (found.length > 0 || !wanted) expect(names(found), `The phone and the server find different fins for ${wanted}:${story()}`).toEqual(names(await getFins(world.anon, { search: wanted })));
  }

  async function checkExport(slot: string, story: () => string) {
    const { client, id } = people[slot]!;
    const data = await client.rpc<{
      account: { id: string }; profile: { username: string; height: string | null; weight: string | null; share_size: boolean };
      boards: { id: string }[]; fins: { id: string }[];
      opinions: { board_id: string; owned: Owned; scores: Record<string, number> }[];
      fin_opinions: { fin_id: string; rating: number }[]; votes: { vote: number; board_name: string; opinion_id: string }[];
      follows: { following_id: string }[]; blocks: { blocked_id: string }[]; wishes: { board_id: string }[];
      reports: { kind: string; target_id: string; reason: string }[];
    }>('export_account');
    const mine = model.surfers[slot];
    const myPairs = (pairs: object) => Object.keys(pairs).filter((key) => key.startsWith(`${slot}>`)).map((key) => key.slice(slot.length + 1));
    expect(data.account.id, story()).toBe(id);
    expect(data.profile, story()).toMatchObject({ height: mine.height ?? null, weight: mine.weight ?? null, share_size: Boolean(mine.shareSize) });
    const pending = model.pending[slot];
    const myBoard = pending?.kind === 'board' ? [boardIds[pending.key]] : [];
    const myFin = pending?.kind === 'fin' ? [finIds[pending.key]] : [];
    expect(data.boards.map(({ id }) => id), story()).toEqual(myBoard);
    expect(data.fins.map(({ id }) => id), story()).toEqual(myFin);
    expect(data.opinions.map((o) => [o.board_id, o.owned, o.scores]).sort(), story()).toEqual([
      ...Object.entries(model.opinions).flatMap(([board, by]) => by[slot] ? [[boardIds[board], by[slot].owned, by[slot].scores]] : []),
      ...myBoard.flatMap((id) => pending.rating ? [[id, 'before', { overall_rating: pending.rating.stars, buy_again: 1 }]] : []),
    ].sort());
    expect(data.fin_opinions.map((o) => [o.fin_id, o.rating]).sort(), story()).toEqual([
      ...Object.entries(model.finOpinions).flatMap(([fin, by]) => by[slot] ? [[finIds[fin], by[slot].rating]] : []),
      ...myFin.flatMap((id) => pending.rating ? [[id, pending.rating.stars]] : []),
    ].sort());
    expect(data.votes.map((vote) => [vote.board_name, vote.vote]).sort(), story()).toEqual(
      Object.entries(model.opinions).flatMap(([board, by]) => Object.values(by).filter((o) => o.votes[slot]).map((o) => [model.boards[board].name, o.votes[slot]])).sort());
    expect(data.follows.map((row) => row.following_id).sort(), story()).toEqual(myPairs(model.follows).map((other) => people[other]!.id).sort());
    expect(data.blocks.map((row) => row.blocked_id).sort(), story()).toEqual(myPairs(model.blocks).map((other) => people[other]!.id).sort());
    expect(data.wishes.map((row) => row.board_id).sort(), story()).toEqual(myPairs(model.wishes).map((board) => boardIds[board]).sort());
    expect(data.reports.map((r) => [r.kind, r.target_id, r.reason]).sort(), story()).toEqual(myPairs(model.reports).map((other) => ['surfer', people[other]!.id, model.reports[`${slot}>${other}`]]).sort());
  }

  async function checkList(story: () => string): Promise<void> {
    const keyOf = (id: string) => Object.keys(boardIds).find((key) => boardIds[key] === id)!;
    const sizes = pick(WANTED);
    const fitting = await getBoards(world.anon, { sizes });
    expect(fitting.map(({ id }) => keyOf(id)).sort(), `Wrong boards for ${JSON.stringify(sizes)}:${story()}`).toEqual(boardsOfSize(model, sizes).sort());
    const splits = (await getBoards(world.anon, { sort: 'controversial' })).map(({ id }) => controversyOf(model, keyOf(id)));
    const inOrder = splits.every((split, index) => index === 0 || split <= splits[index - 1] + 0.001);
    expect(inOrder, `Controversial boards out of order, ${splits}:${story()}`).toBe(true);
  }

  function nextStep(): Step {
    const slot = pick(SLOTS);
    const surfer = model.surfers[slot];
    if (!surfer) {
      return {
        name: `${slot} signs up`,
        run: async () => { await join((people[slot] ??= await world.login()).client); },
        apply: (m) => (m.surfers[slot] = { username: `new ${slot}` }, m),
      };
    }

    const me = people[slot]!;
    const others = Object.keys(model.surfers).filter((s) => s !== slot);
    const boards = Object.keys(model.boards);
    const fins = Object.keys(model.fins);
    const opinions = Object.entries(model.opinions).flatMap(([board, by]) => Object.keys(by).filter((author) => !model.blocks[`${slot}>${author}`]).map((author) => ({ board, author })));
    const file = `photo-${history.length}`;
    const opinionId = async (o: { board: string; author: string }) =>
      (await getOpinions(world.anon, { boardId: boardIds[o.board], userId: people[o.author]!.id }))[0].id;
    const format = history.length % 2 ? 'webp' : 'png';
    const upload = (o: { board: string; author: string }) => async () =>
      savePhoto(me.client, await opinionId(o), { file: new Blob([file], { type: `image/${format}` }), ink: pick(['red', 'blue', 'yellow']) });

    const steps: (() => Step)[] = [
      () => {
        const shaper = recase(pick(['Lost', 'Pyzel', 'Christenson']));
        const shaperKey = shaper.toLowerCase();
        const name = `${shaper} ${recase(pick(['Fish', 'Log']))}`;
        const key = name.toLowerCase();
        const type = pick<BoardType>(['FISH', 'LOG']);
        return {
          name: `${slot} adds board ${name} by ${shaper}`,
          run: async () => {
            boardIds[key] = await addBoard(me.client, { name: ` ${name}`, shaper: `${shaper} `, type });
            await verifyListing(world.catalogue, 'board', boardIds[key], true);
          },
          apply: (m) => (m.shapers[shaperKey] ??= { name: shaper }, m.boards[key] ??= { name, shaper: shaperKey, type, photos: [], shaperPhotos: {}, videos: [], sizes: [] }, m),
        };
      },
      () => {
        const height = pick([`5'10"`, `6'2"`]);
        const weight = pick(['70 kg', '75', '160 lbs', '200 lbs']);
        const username = recase(pick(['Kook', 'Grom', 'SaltyDawg', 'under_score', 'underXscore']));
        const shareSize = random() < 0.5;
        return {
          name: `${slot} becomes ${username}, ${height}, ${weight}, size ${shareSize ? 'shared' : 'private'}`,
          run: () => updateSurfer(me.client, me.id, { height, weight, username, shareSize }),
          apply: (m) => nameTaken(m, slot, username) ? null : (Object.assign(m.surfers[slot], { height, weight, username, shareSize }), m),
        };
      },
      () => {
        const maker = recase(pick(['FCS', 'Futures']));
        const name = recase(pick(['Performer', 'Keel']));
        const key = `${maker} ${name}`.toLowerCase();
        return {
          name: `${slot} adds fin ${maker} ${name}`,
          run: async () => {
            finIds[key] = await addFin(me.client, { maker: ` ${maker}`, name: `${name} ` });
            await verifyListing(world.catalogue, 'fin', finIds[key], true);
          },
          apply: (m) => (m.fins[key] ??= { maker, name }, m),
        };
      },
    ];

    steps.push(() => {
      const pending = model.pending[slot];
      if (!pending) {
        const kind = pick(['board', 'fin'] as const);
        const name = `Prototype ${history.length}`;
        const key = (kind === 'board' ? name : `Workshop ${name}`).toLowerCase();
        return {
          name: `${slot} suggests private ${kind} ${name}`,
          run: async () => {
            if (kind === 'board') boardIds[key] = await addBoard(me.client, { name, shaper: 'Workshop', type: 'FISH' });
            else finIds[key] = await addFin(me.client, { maker: 'Workshop', name });
          },
          apply: (m) => (m.pending[slot] = { kind, key, name }, m),
        };
      }
      const { kind, key } = pending;
      const id = (kind === 'board' ? boardIds : finIds)[key];
      if (random() < (pending.rating ? 0.25 : 0.7)) {
        const stars = pick([1, 3, 5]);
        return {
          name: `${slot} privately rates ${key} ${stars}/5`,
          run: () => kind === 'board'
            ? submitOpinion(me.client, { boardId: id, owned: 'before', scores: { overall_rating: stars, buy_again: 1 }, tags: {} })
            : rateFin(me.client, me.id, { finId: id, rating: stars }),
          apply: (m) => (m.pending[slot].rating = { stars, since: pending.rating?.since ?? history.length }, m),
        };
      }
      const approve = random() < 0.5;
      return {
        name: `review ${key}: ${approve ? 'approve' : 'reject'}`,
        run: () => verifyListing(world.catalogue, kind, id, approve),
        apply: (m) => reviewSuggestion(m, slot, approve),
      };
    });

    if (fins.length) {
      const fin = pick(fins);
      const rating = pick([1, 3, 5, 0, 6]);
      const text = pick([undefined, 'Drivey.', 'Held in when it mattered.', 'Contact spam@example.com']);
      const keepText = random() < 0.5;
      const critic = pick(others.length ? [slot, slot, pick(others)] : [slot]);
      steps.push(() => ({
        name: `${slot} rates fin ${fin} ${rating}/5${critic === slot ? '' : ` as ${critic}`}${keepText ? ', keeping the words' : ''}`,
        run: () => rateFin(me.client, people[critic]!.id, { finId: finIds[fin], rating, text, keepText }),
        apply: (m) => {
          if (critic !== slot || rating < 1 || rating > 5 || text?.includes('@')) return null;
          (m.finOpinions[fin] ??= {})[slot] = { rating, text: text ?? (keepText ? m.finOpinions[fin][slot]?.text : undefined) };
          return m;
        },
      }));
      const authors = Object.keys(model.finOpinions[fin] ?? {});
      if (authors.length) steps.push(() => {
        const author = pick(authors);
        let id: string;
        return {
          name: `${slot} deletes ${author}'s opinion on fin ${fin}`,
          run: async () => deleteFinOpinion(me.client, (id ??= (await getFinPage(world.anon, finIds[fin]))!.opinions.find(({ userId }) => userId === people[author]!.id)!.id)),
          apply: (m) => author === slot ? (delete m.finOpinions[fin][slot], m) : null,
          refusedSilently: author !== slot,
        };
      });
    }

    if (boards.length) {
      const rate = (): Step => {
        const board = pick(boards);
        const rating = pick([1, 2, 3, 4, 5, 5, 0, 6, 1000]);
        const speed = pick([undefined, 5, 6, 6, 7, 11]);
        const scores: Record<string, number> = { overall_rating: rating, buy_again: pick([0, 1]), ...(speed && { speed }) };
        const keepRest = random() < 0.3;
        const owned = pick<Owned | undefined>([undefined, 'now', 'before', 'never']);
        const tags = pick<Record<string, string[]>>([{}, { fin_setup: ['TWIN'] }, { quiver_role: ['DAILY DRIVER'] }, { fin: [] }, ...fins.map((fin) => ({ fin: [fin] }))]);
        const construction = pick([undefined, [], ['PU'], ['EPS'], ['Lib Tech'], ['Flax / recycled foam']]);
        if (construction) tags.construction = construction;
        const text = pick([undefined, 'Paddles like a log.', `Magic. "It's" 100% \\ mine`, 'See https://spam.example']);
        return {
          name: `${slot} rates ${board} ${rating}/5, speed ${speed}${keepRest ? ', keeping the rest' : ''}, has it ${owned}`,
          run: () => submitOpinion(me.client, { owned, keepRest, boardId: boardIds[board], text, scores, tags: { ...tags, ...(tags.fin && { fin: tags.fin.map((fin) => finIds[fin]) }) } }),
          apply: (m) => {
            if (rating < 1 || rating > 5 || (speed ?? 1) > 10 || text?.includes('https://')) return null;
            const old = m.opinions[board]?.[slot];
            const rest = keepRest ? old : undefined;
            (m.opinions[board] ??= {})[slot] = {
              text: text ?? rest?.text, scores: { ...rest?.scores, ...scores }, tags: editedTags(old?.tags, tags, keepRest), votes: old?.votes ?? {}, owned: owned ?? old?.owned ?? 'now', since: old?.since ?? history.length,
            };
            if (m.opinions[board][slot].owned === 'now') delete m.wishes[`${slot}>${board}`];
            return m;
          },
        };
      };
      steps.push(() => {
        const board = pick(boards);
        const wished = `${slot}>${board}`;
        const forger = others.length ? pick(others) : undefined;
        return pick<Step>([
          { name: `${slot} wishes for ${board}`, run: () => wish(me.client, me.id, boardIds[board]), apply: (m) => (m.wishes[wished] = true, m) },
          { name: `${slot} stops wishing for ${board}`, run: () => unwish(me.client, me.id, boardIds[board]), apply: (m) => (delete m.wishes[wished], m) },
          ...(forger ? [
            { name: `${slot} wishes for ${board} as ${forger}`, run: () => wish(me.client, people[forger]!.id, boardIds[board]), apply: () => null, refusedSilently: Boolean(model.wishes[`${forger}>${board}`]) },
          ] : []),
        ]);
      }, rate, rate, rate, () => {
        const board = pick(boards);
        const youtube = `review${history.length}`.padEnd(11, '_');
        return pick<Step>([
          {
            name: `we add video ${youtube} to ${board}`,
            run: () => world.addVideo(boardIds[board], youtube),
            apply: (m) => (m.boards[board].videos.push(youtube), m),
          },
          {
            name: `${slot} sneaks video ${youtube} onto ${board}`,
            run: () => me.client.upsert('board_videos', { board_id: boardIds[board], youtube, critic: slot, about: 'My shop', minutes: 1 }, { onConflict: 'board_id,youtube' }),
            apply: () => null,
          },
        ]);
      }, () => {
        const board = pick(boards);
        const sizes = STOCK.filter(() => random() < 0.5);
        const constructions = pick([null, ['PU'], ['EPS', 'Lib Tech']]);
        return {
          name: `we list ${sizes.map(([length]) => length).join(', ') || 'no'} inch sizes and ${constructions ?? 'no constructions'} for ${board}`,
          run: () => world.listStock(boardIds[board], sizes, constructions),
          apply: (m) => (m.boards[board].sizes = sizes, m.boards[board].constructions = constructions ?? undefined, m),
        };
      }, () => {
        const board = pick(boards);
        const picture = pick<Picture>([{ angle: 'deck', ink: 'blue' }, { angle: 'bottom', ink: null }, { angle: 'side', ink: null }]);
        return {
          name: `the catalogue gets the ${picture.angle} of ${board}, ${file}`,
          run: () => savePicture(world.catalogue, boardIds[board], picture, new TextEncoder().encode(file).buffer as ArrayBuffer),
          apply: (m) => (m.boards[board].shaperPhotos[picture.angle] = file, m),
          stateIfInterrupted: (m) => (delete m.boards[board].shaperPhotos[picture.angle], m),
        };
      });
    }

    if (opinions.length) steps.push(
      () => {
        const target = pick(opinions);
        const vote = pick([1, -1, 0] as const);
        return {
          name: `${slot} votes ${vote} on ${target.author}'s ${target.board}`,
          run: async () => voteOnOpinion(me.client, me.id, await opinionId(target), vote),
          apply: (m) => {
            const { votes } = m.opinions[target.board][target.author];
            if (vote === 0) delete votes[slot];
            else votes[slot] = vote;
            return m;
          },
        };
      },
      () => {
        const target = pick(opinions);
        const owned = pick<Owned>(['now', 'before', 'never']);
        const mine = target.author === slot;
        return {
          name: `${slot} says ${target.author} has ${target.board} ${owned}`,
          run: async () => setOwned(me.client, await opinionId(target), owned),
          apply: (m) => {
            if (!mine) return null;
            m.opinions[target.board][slot].owned = owned;
            if (owned === 'now') delete m.wishes[`${slot}>${target.board}`];
            return m;
          },
          refusedSilently: !mine,
        };
      },
      () => {
        const target = pick(opinions);
        const { board } = target;
        const mine = target.author === slot;
        return pick<Step>([
          {
            name: `${slot} adds photo ${file} to ${target.author}'s ${board}`,
            run: upload(target),
            apply: (m) => mine ? (forgetPhotos(m, slot, board).boards[board].photos.push({ by: slot, file: `${file}.${format}` }), m) : null,
          },
          {
            name: `${slot} removes the photo from ${target.author}'s ${board}`,
            run: async () => removePhoto(me.client, await opinionId(target)),
            apply: (m) => mine ? forgetPhotos(m, slot, board) : null,
            refusedSilently: !mine,
          },
        ]);
      },
      () => {
        const target = pick(opinions);
        const mine = target.author === slot;
        let id: string;
        return {
          name: `${slot} deletes ${target.author}'s opinion on ${target.board}`,
          run: async () => deleteOpinion(me.client, (id ??= await opinionId(target))),
          apply: (m) => mine ? (delete forgetPhotos(m, slot, target.board).opinions[target.board][slot], m) : null,
          stateIfInterrupted: (m) => forgetPhotos(m, slot, target.board),
          refusedSilently: !mine,
        };
      },
    );

    if (others.length) steps.push(
      () => {
        const other = pick(others);
        const pair = `${slot}>${other}`;
        return pick<Step>([
          ...(!model.blocks[pair] ? [{ name: `${pair} follow`, run: () => follow(me.client, me.id, people[other]!.id), apply: (m: Model) => (m.follows[pair] = true, m) }] : []),
          { name: `${pair} unfollow`, run: () => unfollow(me.client, me.id, people[other]!.id), apply: (m) => (delete m.follows[pair], m) },
          { name: `${pair} block`, run: () => setBlocked(me.client, people[other]!.id, true), apply: (m) => (m.blocks[pair] = true, delete m.follows[pair], m) },
          { name: `${pair} unblock`, run: () => setBlocked(me.client, people[other]!.id, false), apply: (m) => (delete m.blocks[pair], m) },
          { name: `${pair} report`, run: () => reportContent(me.client, 'surfer', people[other]!.id, 'Please review this profile.'), apply: (m) => (m.reports[pair] = 'Please review this profile.', m) },
        ]);
      },
      () => {
        const victim = pick(others);
        const target = people[victim]!.id;
        return pick<Step>([
          { name: `${slot} edits ${victim}'s profile`, run: () => updateSurfer(me.client, target, { height: 'tiny' }), apply: () => null, refusedSilently: true },
          { name: `${slot} follows as ${victim}`, run: () => follow(me.client, target, me.id), apply: () => null },
        ]);
      },
    );

    if (random() < 0.05) return {
      name: `${slot} deletes their account`,
      run: async () => { await deleteAccount(me.client, me.id); delete people[slot]; },
      apply: (m) => (forgetSurfer(m, slot), m),
      stateIfInterrupted: (m) => forgetPhotos(m, slot),
    };
    return pick(steps)();
  }

  for (let i = 0; i < STEPS; i++) {
    const step = nextStep();
    const before = model;
    const after = step.apply(structuredClone(before));
    const fault = after && random() < 0.35
      ? { kind: pick(['request lost', 'reply lost'] as const), writesUntil: pick([0, 0, 1]) }
      : null;
    history.push(fault ? `${step.name} (${fault.kind} at write ${fault.writesUntil + 1})` : step.name);
    const story = () => `\nSEED=${seed}\n${history.map((line, n) => `${n + 1}. ${line}`).join('\n')}\n`;

    const failure: unknown = await world.withFault(fault, step.run).then(() => null, (error) => error);
    if (after === null) {
      if (!failure && !step.refusedSilently) expect.fail(`Should have been refused:${story()}`);
    } else if (failure) {
      if (!fault) expect.fail(`Failed on a good connection: ${JSON.stringify(failure)}${story()}`);
      const seen = await whatSurfersSee();
      const allowed = [before, after, step.stateIfInterrupted?.(structuredClone(before)) ?? before];
      if (!allowed.some((m) => isDeepStrictEqual(seen, whatSurfersShouldSee(m, SLOTS)))) {
        expect(seen, `Left half done:${story()}`).toEqual(whatSurfersShouldSee(before, SLOTS));
      }
      await step.run().catch((error) => expect.fail(`Trying again failed: ${JSON.stringify(error)}${story()}`));
    }
    model = after ?? before;
    if (random() < 0.2) world.dropOneRead();
    expect(await whatSurfersSee(), `Surfers see the wrong thing:${story()}`).toEqual(whatSurfersShouldSee(model, SLOTS));
    await checkCatalogue(story);
    if ((i % 5 === 0 || i === STEPS - 1) && Object.keys(model.surfers).length) await checkExport(pick(Object.keys(model.surfers)), story);
    if (Object.keys(model.fins).length > 0) {
      const { maker, name } = pick(Object.values(model.fins));
      const typo = misspell(random, `${maker} ${name}`);
      expect((await getFins(world.anon, { search: typo })).map((fin) => fin.name), `Searching "${typo}" misses ${maker} ${name}:${story()}`).toContain(name);
    }
    if (Object.keys(model.boards).length > 0) {
      await checkHome(story);
      await checkList(story);
      if (Object.keys(model.surfers).length > 0) await checkPages(story);
      const { name, shaper, type } = pick(Object.values(model.boards));
      const maker = model.shapers[shaper].name;
      const search = pick([`${name} ${maker}`, `${maker}  ${name}`.toUpperCase(), `${name}${maker}`.replace(/ /g, ''), name.split(' ').reverse().join('-')]);
      const found = await getBoards(world.anon, { search, type });
      expect(found.map((board) => board.name), `Searching "${search}" misses it:${story()}`).toContain(name);
      const typo = misspell(random, `${name} ${maker}`);
      expect((await getBoards(world.anon, { search: typo })).map((board) => board.name), `Searching "${typo}" misses ${name}:${story()}`).toContain(name);
    }
  }
});

function nameTaken(model: Model, slot: string, username: string): boolean {
  return Object.entries(model.surfers).some(([s, { username: u }]) => s !== slot && u.toLowerCase() === username.toLowerCase());
}
