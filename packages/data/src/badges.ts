import type { Badge } from './types.ts';

export function badgesFor({ opinions, upvotes, longest }: { opinions: number; upvotes: number; longest: number }): Badge[] {
  return [
    { id: 'started', name: "Kook's Getting Started", how: 'Rate your first board.', count: opinions, target: 1 },
    { id: 'corelord', name: 'Wannabe Corelord', how: 'Rate 10 boards.', count: opinions, target: 10 },
    { id: 'wordsmith', name: 'Wordsmith', how: 'Write 100 words about one board.', count: longest, target: 100 },
    { id: 'enabler', name: 'Serial Enabler', how: 'Get 50 upvotes on your opinions.', count: upvotes, target: 50 },
  ];
}
