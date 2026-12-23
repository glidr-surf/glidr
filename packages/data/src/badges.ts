import type { Client } from './client.ts';
import { getOpinions } from './queries/opinions.ts';
import type { Badge, BadgeId, Opinion } from './types.ts';

const WORDSMITH_WORDS = 100;

const BADGES: { id: BadgeId; name: string; description: string; howToEarn: string; target: number; progress: (opinions: Opinion[]) => number }[] = [
  {
    id: 'kooks-getting-started',
    name: "Kook's Getting Started",
    description: 'Submitted your first opinion.',
    howToEarn: 'Submit one opinion on any board.',
    target: 1,
    progress: (opinions) => opinions.length,
  },
  {
    id: 'wannabe-corelord',
    name: 'Wannabe Corelord',
    description: 'Submitted 10 opinions.',
    howToEarn: 'Submit 10 opinions.',
    target: 10,
    progress: (opinions) => opinions.length,
  },
  {
    id: 'wordsmith',
    name: 'Wordsmith',
    description: 'Wrote an opinion longer than 100 words.',
    howToEarn: 'Submit an opinion with at least 100 words of text.',
    target: 1,
    progress: (opinions) => opinions.filter(({ text }) => (text?.split(/\s+/).length ?? 0) >= WORDSMITH_WORDS).length,
  },
  {
    id: 'serial-enabler',
    name: 'Serial Enabler',
    description: 'Your opinions have earned 50 upvotes in total.',
    howToEarn: 'Accumulate 50 upvotes across all your opinions.',
    target: 50,
    progress: (opinions) => opinions.reduce((total, { upvotes }) => total + upvotes, 0),
  },
  {
    id: 'hot-take-merchant',
    name: 'Hot Take Merchant',
    description: 'Had 3 opinions reach the top of a board page.',
    howToEarn: 'Get 3 opinions voted to the top of their board page.',
    target: 3,
    progress: () => 0,
  },
];

export async function computeBadges(client: Client, userId: string): Promise<Badge[]> {
  const opinions = await getOpinions(client, { userId });
  return BADGES.map(({ progress, target, ...badge }) => {
    const count = progress(opinions);
    return count >= target ? { ...badge, earned: true } : { ...badge, earned: false, progress: count, target };
  });
}
