import type { Board, Opinion } from '@glidr/data';
import { asDims, feet, fraction } from './dims';
import { isSameSize, type Size } from './surfer';
import { RIDE, sentence, WAVE_SIZES } from './words';

const CLEAR_GAP = 0.75;
const SAME_VOLUME = 2;

export const average = (values: number[]): number => values.reduce((sum, value) => sum + value, 0) / values.length;

export const scoresOf = (opinions: Opinion[], key: string): number[] => opinions.flatMap(({ scores }) => scores[key] ?? []);

export function buyAgain(opinions: Opinion[]): { yes: number; asked: number } {
  const answers = scoresOf(opinions, 'buy_again');
  return { yes: answers.filter((answer) => answer === 1).length, asked: answers.length };
}

export function common(opinions: Opinion[], tag: string, count: number): string {
  const seen = new Map<string, number>();
  for (const value of opinions.flatMap(({ tags }) => tags[tag] ?? [])) seen.set(value, (seen.get(value) ?? 0) + 1);
  return [...seen].sort(([, a], [, b]) => b - a).slice(0, count).map(([value]) => sentence(value)).join(', ');
}

export function wavesRidden(opinions: Opinion[]): number[] {
  const answered = opinions.filter(({ tags }) => tags.wave_size);
  return WAVE_SIZES.map((size) => answered.filter(({ tags }) => tags.wave_size.includes(size)).length / Math.max(1, answered.length));
}

export const helpfulness = ({ upvotes, downvotes }: Opinion): number => upvotes - downvotes;

export function forReader(opinions: Opinion[], reader: { id: string; size: Size; follows: string[] } | null): Opinion[] {
  const rank = (opinion: Opinion): number => {
    if (!reader) return 0;
    if (opinion.userId === reader.id) return 4;
    const size = isSameSize({ height: opinion.userHeight, weight: opinion.userWeight }, reader.size) ? 2 : 0;
    return size + (reader.follows.includes(opinion.userId) ? 1 : 0);
  };
  return [...opinions].sort((a, b) => rank(b) - rank(a) || helpfulness(b) - helpfulness(a) || b.createdAt.localeCompare(a.createdAt));
}

export function verdict(boards: Board[], opinions: Opinion[][]): string {
  const wins: string[][] = [[], []];
  let compared = 0;
  for (const { key, better } of RIDE) {
    const [left, right] = opinions.map((list) => scoresOf(list, key));
    if (left.length < 2 || right.length < 2) continue;
    compared++;
    const gap = average(left) - average(right);
    if (Math.abs(gap) >= CLEAR_GAP) wins[gap > 0 ? 0 : 1].push(better);
  }
  if (compared === 0) return 'Too few opinions to call it.';
  const said = wins.flatMap((list, side) =>
    list.length ? `${boards[side].name} is ${list.length > 1 ? `${list.slice(0, -1).join(', ')} and ${list.at(-1)}` : list[0]}.` : []);
  return said.join(' ') || "Surfers can't split them.";
}

export function sameLitres(boards: Board[]): { litres: number; sizes: string[] } | null {
  const sizes = boards.map(({ stockSizes = [] }) => stockSizes.map(asDims).filter(({ volume }) => volume));
  if (sizes.some((list) => list.length === 0)) return null;
  const volumes = sizes.map((list) => list.map(({ volume }) => volume!));
  const low = Math.max(...volumes.map((list) => Math.min(...list)));
  const high = Math.min(...volumes.map((list) => Math.max(...list)));
  if (low > high) return null;
  const litres = Math.round((low + high) / 2);
  const gap = ({ volume }: { volume?: number }) => Math.abs(volume! - litres);
  const nearest = sizes.map((list) => list.reduce((best, size) => (gap(size) < gap(best) ? size : best)));
  if (nearest.some((size) => gap(size) > SAME_VOLUME)) return null;
  return { litres, sizes: nearest.map(({ length, width }) => `${feet(length!)} × ${fraction(width!)}`) };
}

export function riddenBoth([left, right]: Opinion[][]): [Opinion, Opinion][] {
  return left.flatMap((one) => {
    const other = right.find(({ userId }) => userId === one.userId);
    return other ? [[one, other] as [Opinion, Opinion]] : [];
  });
}
