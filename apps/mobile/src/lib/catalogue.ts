import { useSyncExternalStore } from 'react';
import { getBoards, getCatalogue, openCatalogue, searchBoards, type Board, type Catalogue, type SavedCatalogue, type Scores } from '@glidr/data';
import { refreshScreens } from './load';
import { publishedBoard } from './published';
import { supabase } from './supabase';

const STORE = 'glidr-data';
const LISTS = '/catalogue';
const SCORES = '/scores';
const STALE_MS = 10 * 60_000;

let catalogue: Catalogue | null = null;
let lists: SavedCatalogue | undefined;
let checkedAt = 0;
const listeners = new Set<() => void>();

const store = async (): Promise<Cache | undefined> => (typeof caches === 'undefined' ? undefined : caches.open(STORE).catch(() => undefined));
const keep = async (name: string, value: unknown): Promise<void> => { await (await store())?.put(name, Response.json(value)).catch(() => undefined); };

function show(news: SavedCatalogue, scores: Scores): void {
  lists = news;
  catalogue = openCatalogue(supabase, news, scores);
  for (const listener of listeners) listener();
}

async function restore(): Promise<void> {
  const kept = await store();
  const [saved, scores] = await Promise.all([LISTS, SCORES].map(async (name) => (await kept?.match(name))?.json()));
  if (saved && scores && !catalogue) show(saved, scores);
}
const restored = restore().catch(() => undefined);

export async function refreshCatalogue(): Promise<void> {
  if (Date.now() - checkedAt < STALE_MS) return;
  checkedAt = Date.now();
  await restored;
  try {
    const { news = lists, scores } = await getCatalogue(supabase, lists?.version);
    if (!news) return;
    if (news !== lists) void keep(LISTS, news);
    void keep(SCORES, scores);
    show(news, scores);
  } catch {
    checkedAt = 0;
  }
}

export function refreshEverything(): void {
  refreshScreens();
  checkedAt = 0;
  void refreshCatalogue();
}

export function useCatalogue(): Catalogue | null {
  return useSyncExternalStore(
    (listener) => { listeners.add(listener); return () => { listeners.delete(listener); }; },
    () => catalogue,
    () => null,
  );
}

export function useKnownBoards(ids: string[]): (Board | undefined)[] {
  const boards = useCatalogue()?.boards;
  return ids.map((id) => boards?.find((board) => board.id === id) ?? publishedBoard(id));
}

export const knownBoard = (id: string): Board | undefined => catalogue?.boards.find((board) => board.id === id) ?? publishedBoard(id);

export async function bestMatch(search: string): Promise<Board | undefined> {
  return (catalogue && searchBoards(catalogue.boards, { search })[0]) ?? (await getBoards(supabase, { search, limit: 1 }))[0];
}
