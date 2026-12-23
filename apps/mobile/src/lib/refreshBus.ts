const dirty = new Set<string>();

export function markDirty(...keys: string[]): void {
  for (const k of keys) dirty.add(k);
}

export function consumeDirty(key: string): boolean {
  if (!dirty.has(key)) return false;
  dirty.delete(key);
  return true;
}

export const boardKey = (id: string) => `board:${id}`;
export const PROFILE_KEY = 'profile';
