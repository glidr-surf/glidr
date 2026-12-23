import type { Shaper } from '../types';

export function filterShapers(shapers: Shaper[], query: string) {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  return shapers.filter(
    (s) => s.name.toLowerCase().includes(q) || (s.location?.toLowerCase().includes(q) ?? false),
  );
}
