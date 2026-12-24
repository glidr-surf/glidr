import type { BoardFacts, Comparison } from '@glidr/data';
import { RIDE, sentence, WAVE_SIZES } from './words';

export const listed = (tags: string[]): string => tags.map(sentence).join(', ');

export const waveShares = ({ waves }: BoardFacts): number[] => WAVE_SIZES.map((size) => waves[size] ?? 0);

export function verdict({ sides, isCallable }: Comparison): string {
  if (!isCallable) return 'Too few opinions to call it.';
  const said = sides.flatMap(({ board, wins }) => {
    const better = RIDE.filter(({ key }) => wins.includes(key)).map((ride) => ride.better);
    if (better.length === 0) return [];
    return `${board.name} is ${better.length > 1 ? `${better.slice(0, -1).join(', ')} and ${better.at(-1)}` : better[0]}.`;
  });
  return said.join(' ') || "Surfers can't split them.";
}
