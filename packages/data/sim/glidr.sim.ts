import { isDeepStrictEqual } from 'node:util';
import { afterAll, beforeAll, expect, it } from 'vitest';
import {
  createProfile, deleteAccount, deleteOpinion, follow, getBoards, getFollowing, getOpinions, getProfile, getShapers,
  getVotes, removePhoto, savePhoto, submitBoard, submitOpinion, submitShaper, unfollow, updateProfile, voteOnOpinion,
  type BoardType, type Client,
} from '../src/index.ts';
import { EMPTY, forgetPhotos, forgetSurfer, whatSurfersShouldSee, type Model, type SurferView } from './model.ts';
import { pickFrom, randomFrom, SEEDS } from './random.ts';
import { World } from './world.ts';

const STEPS = Number(process.env.STEPS ?? 60);
const SLOTS = ['a', 'b', 'c', 'd'];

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

it.each(SEEDS)('seed %i', async (seed) => {
  await world.reset();
  const random = randomFrom(seed);
  const people: Record<string, { id: string; client: Client } | undefined> = {};
  const boardIds: Record<string, string> = {};
  const shaperIds: Record<string, string> = {};
  const history: string[] = [];
  let model = EMPTY;

  const pick = pickFrom(random);
  const recase = (name: string) => pick([name, name.toUpperCase(), name.toLowerCase()]);

  const photoIn = async (url?: string) => url && (await world.download(url));

  async function whatSurfersSee(): Promise<SurferView> {
    const boards = await getBoards(world.anon);
    const nameOf = new Map(boards.map((b) => [b.id, b.name]));
    const opinions = await getOpinions(world.anon, {});
    const slotOf = (id: string) => SLOTS.find((slot) => people[slot]?.id === id)!;
    const byName = (a: { name: string }, b: { name: string }) => (a.name < b.name ? -1 : 1);
    return {
      boards: (await Promise.all(boards.map(async ({ name, shaper, type, photo, rating, opinionCount, buyAgainPercent }) =>
        ({ name, shaper, type, photo: await photoIn(photo?.url), photoBy: photo?.by?.username, rating, opinionCount, buyAgainPercent })))).sort(byName),
      shapers: (await getShapers(world.anon)).map(({ name, boardCount, opinionCount, avgRating }) =>
        ({ name, boardCount, opinionCount, avgRating })).sort(byName),
      opinions: (await Promise.all(opinions.map(async (o) => ({
        board: nameOf.get(o.boardId)!, username: o.username, height: o.userHeight, text: o.text, photo: await photoIn(o.photo?.url),
        scores: o.scores, tags: o.tags, upvotes: o.upvotes, downvotes: o.downvotes,
      })))).sort((a, b) => (a.board + a.username < b.board + b.username ? -1 : 1)),
      profiles: await Promise.all(SLOTS.map(async (slot) => {
        const profile = people[slot] && (await getProfile(world.anon, people[slot].id));
        if (!profile) return null;
        const { id, username, height, opinionCount, magicBoardCount, followersCount, followingCount } = profile;
        const votes = await getVotes(world.anon, id, opinions.map((o) => o.id));
        return {
          username, height, opinionCount, magicBoardCount, followersCount, followingCount,
          following: (await getFollowing(world.anon, id)).map(slotOf).sort(),
          votes: opinions.filter((o) => votes[o.id]).map((o) => `${votes[o.id]} ${nameOf.get(o.boardId)!.toLowerCase()} ${slotOf(o.userId)}`).sort(),
        };
      })),
    };
  }

  function nextStep(): Step {
    const slot = pick(SLOTS);
    const surfer = model.surfers[slot];
    if (!surfer) {
      const username = recase(pick(['Kook', 'Grom', 'SaltyDawg', 'under_score', 'underXscore']));
      return {
        name: `${slot} signs up as ${username}`,
        run: async () => {
          const me = (people[slot] ??= await world.login());
          await createProfile(me.client, { id: me.id, username });
        },
        apply: (m) => nameTaken(m, slot, username) ? null : (m.surfers[slot] = { username }, m),
      };
    }

    const me = people[slot]!;
    const others = Object.keys(model.surfers).filter((s) => s !== slot);
    const boards = Object.keys(model.boards);
    const opinions = Object.entries(model.opinions).flatMap(([board, by]) => Object.keys(by).map((author) => ({ board, author })));
    const file = `photo-${history.length}`;
    const opinionId = async (o: { board: string; author: string }) =>
      (await getOpinions(world.anon, { boardId: boardIds[o.board], userId: people[o.author]!.id }))[0].id;
    const upload = (o: { board: string; author: string }) => async () =>
      savePhoto(me.client, await opinionId(o), { file: new TextEncoder().encode(file).buffer as ArrayBuffer, ink: pick(['red', 'blue', 'yellow']) });

    const steps: (() => Step)[] = [
      () => {
        const name = recase(pick(['Lost', 'Pyzel', 'Christenson']));
        const key = name.toLowerCase();
        return {
          name: `${slot} adds shaper ${name}`,
          run: async () => { shaperIds[key] = await submitShaper(me.client, { name }); },
          apply: (m) => (m.shapers[key] ??= { name }, m),
        };
      },
      () => {
        const height = pick([`5'10"`, `6'2"`]);
        const username = pick([surfer.username, recase(pick(['Kook', 'Grom', 'SaltyDawg']))]);
        return {
          name: `${slot} becomes ${username}, ${height}`,
          run: () => updateProfile(me.client, me.id, { height, username }),
          apply: (m) => nameTaken(m, slot, username) ? null : (Object.assign(m.surfers[slot], { height, username }), m),
        };
      },
    ];

    if (Object.keys(model.shapers).length) steps.push(() => {
      const shaper = pick(Object.keys(model.shapers));
      const name = `${shaper} ${recase(pick(['Fish', 'Log']))}`;
      const key = name.toLowerCase();
      const type = pick<BoardType>(['FISH', 'LOG']);
      return {
        name: `${slot} adds board ${name}`,
        run: async () => { boardIds[key] = await submitBoard(me.client, { name, shaperId: shaperIds[shaper], type }); },
        apply: (m) => (m.boards[key] ??= { name, shaper, type, photos: [] }, m),
      };
    });

    if (boards.length) {
      const rate = (): Step => {
        const board = pick(boards);
        const rating = pick([1, 2, 3, 4, 5, 5, 0, 6, 1000]);
        const speed = pick([undefined, 1, 7, 10, 11]);
        const scores = { overall_rating: rating, buy_again: pick([0, 1]), ...(speed && { speed }) };
        const tags = pick<Record<string, string[]>>([{}, { fin_setup: ['TWIN'] }, { vibe_tag: ['KOOK CANNON'] }]);
        const text = pick([undefined, 'Paddles like a log.', `Magic. "It's" 100% \\ mine`]);
        return {
          name: `${slot} rates ${board} ${rating}/5, speed ${speed}`,
          run: () => submitOpinion(me.client, { boardId: boardIds[board], text, scores, tags }),
          apply: (m) => {
            if (rating < 1 || rating > 5 || (speed ?? 1) > 10) return null;
            const votes = m.opinions[board]?.[slot]?.votes ?? {};
            (m.opinions[board] ??= {})[slot] = { text, scores, tags, votes };
            return m;
          },
        };
      };
      steps.push(rate, rate, rate);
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
        const { board } = target;
        const mine = target.author === slot;
        return pick<Step>([
          {
            name: `${slot} adds photo ${file} to ${target.author}'s ${board}`,
            run: upload(target),
            apply: (m) => mine ? (forgetPhotos(m, slot, board).boards[board].photos.push({ by: slot, file }), m) : null,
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
          { name: `${pair} follow`, run: () => follow(me.client, me.id, people[other]!.id), apply: (m) => (m.follows[pair] = true, m) },
          { name: `${pair} unfollow`, run: () => unfollow(me.client, me.id, people[other]!.id), apply: (m) => (delete m.follows[pair], m) },
        ]);
      },
      () => {
        const victim = pick(others);
        const target = people[victim]!.id;
        return pick<Step>([
          { name: `${slot} edits ${victim}'s profile`, run: () => updateProfile(me.client, target, { height: 'tiny' }), apply: () => null, refusedSilently: true },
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
    if (Object.keys(model.boards).length > 0) {
      const { name, shaper, type } = pick(Object.values(model.boards));
      const maker = model.shapers[shaper].name;
      const search = pick([`${name} ${maker}`, `${maker}  ${name}`.toUpperCase(), `${name}${maker}`.replace(/ /g, ''), name.split(' ').reverse().join('-')]);
      const found = await getBoards(world.anon, { search, type });
      expect(found.map((board) => board.name), `Searching "${search}" misses it:${story()}`).toContain(name);
    }
  }
});

function nameTaken(model: Model, slot: string, username: string): boolean {
  return Object.entries(model.surfers).some(([s, { username: u }]) => s !== slot && u.toLowerCase() === username.toLowerCase());
}
