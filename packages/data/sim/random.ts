export const SEEDS = process.env.SEED
  ? [Number(process.env.SEED)]
  : Array.from({ length: Number(process.env.SEEDS ?? 25) }, (_, i) => Number(process.env.FROM ?? 1) + i);

export function randomFrom(seed: number): () => number {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function misspell(random: () => number, name: string): string {
  const words = name.split(' ');
  const long = words.flatMap((word, index) => (word.length > 3 ? [index] : []));
  const index = long[Math.floor(random() * long.length)]!;
  const word = words[index]!;
  const at = 1 + Math.floor(random() * (word.length - 2));
  const [head, tail] = [word.slice(0, at), word.slice(at)];
  const slips = [head + tail.slice(1), `${head}x${tail}`, `${head}x${tail.slice(1)}`, head + tail[1] + tail[0] + tail.slice(2)];
  words[index] = slips[Math.floor(random() * slips.length)]!;
  return words.join(' ');
}

export function pickFrom(random: () => number): <T>(items: readonly T[]) => T {
  return (items) => items[Math.floor(random() * items.length)];
}
