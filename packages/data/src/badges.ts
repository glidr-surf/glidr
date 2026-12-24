import type { Badge, BadgeId } from './types.ts';

interface Tally { opinions: number; upvotes: number; longest: number }

const WORDSMITH_WORDS = 100;

const BADGES: { id: BadgeId; name: string; description: string; howToEarn: string; target: number; progress: (tally: Tally) => number }[] = [
  {
    id: 'kooks-getting-started',
    name: "Kook's Getting Started",
    description: 'Submitted your first opinion.',
    howToEarn: 'Submit one opinion on any board.',
    target: 1,
    progress: ({ opinions }) => opinions,
  },
  {
    id: 'wannabe-corelord',
    name: 'Wannabe Corelord',
    description: 'Submitted 10 opinions.',
    howToEarn: 'Submit 10 opinions.',
    target: 10,
    progress: ({ opinions }) => opinions,
  },
  {
    id: 'wordsmith',
    name: 'Wordsmith',
    description: 'Wrote an opinion longer than 100 words.',
    howToEarn: 'Submit an opinion with at least 100 words of text.',
    target: 1,
    progress: ({ longest }) => Number(longest >= WORDSMITH_WORDS),
  },
  {
    id: 'serial-enabler',
    name: 'Serial Enabler',
    description: 'Your opinions have earned 50 upvotes in total.',
    howToEarn: 'Accumulate 50 upvotes across all your opinions.',
    target: 50,
    progress: ({ upvotes }) => upvotes,
  },
];

export function badgesFor(tally: Tally): Badge[] {
  return BADGES.map(({ progress, target, ...badge }) => {
    const count = progress(tally);
    return count >= target ? { ...badge, earned: true } : { ...badge, earned: false, progress: count, target };
  });
}
