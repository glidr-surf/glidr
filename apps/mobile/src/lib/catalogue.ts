import { useSyncExternalStore } from 'react';
import { getBoards, getCatalogue, openCatalogue, searchBoards, type Board, type Catalogue, type SavedCatalogue } from '@glidr/data';
import { forgetAnswers, refreshScreens } from './load';
import { publishedBoard } from './published';
import { supabase } from './supabase';

const STALE_MS = 10 * 60_000;

let catalogue: Catalogue | null = null;
let hasFailed = false;
let lists: SavedCatalogue | undefined;
let checkedAt = 0;
const listeners = new Set<() => void>();

let published: Promise<SavedCatalogue | undefined> | undefined;

function publishedLists(): Promise<SavedCatalogue | undefined> {
  return published ??= fetch('/shelf.json').then((response) => (response.ok ? response.json() : undefined)).catch(() => undefined);
}

let generation = 0;
let request = 0;
let guest = false;

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function forgetReader(isGuest = false): void {
  guest = isGuest;
  generation++;
  request++;
  checkedAt = 0;
  catalogue = null;
  lists = undefined;
  forgetAnswers();
  for (const listener of listeners) listener();
}

export function useReaderGeneration(): number {
  return useSyncExternalStore(subscribe, () => generation, () => 0);
}

export async function refreshCatalogue(): Promise<void> {
  if (Date.now() - checkedAt < STALE_MS) return;
  checkedAt = Date.now();
  const attempt = ++request;
  try {
    lists ??= await publishedLists();
    const { news = lists, scores, pending } = await getCatalogue(supabase, lists?.version);
    if (!news || attempt !== request) return;
    lists = news;
    catalogue = openCatalogue(supabase, news, scores, pending);
    hasFailed = false;
    for (const listener of listeners) listener();
  } catch {
    if (attempt !== request) return;
    checkedAt = 0;
    hasFailed = true;
    for (const listener of listeners) listener();
  }
}

export function refreshEverything(): void {
  refreshScreens();
  checkedAt = 0;
  void refreshCatalogue();
}

export function useCatalogue(): Catalogue | null {
  return useSyncExternalStore(
    subscribe,
    () => catalogue,
    () => null,
  );
}

export function useIsCatalogueComing(): boolean {
  return useSyncExternalStore(subscribe, () => !catalogue && !hasFailed, () => true);
}

export function useKnownBoards(ids: string[]): (Board | undefined)[] {
  const boards = useCatalogue()?.boards;
  return ids.map((id) => boards?.find((board) => board.id === id) ?? (guest ? publishedBoard(id) : undefined));
}

export const knownBoard = (id: string): Board | undefined => catalogue?.boards.find((board) => board.id === id) ?? (guest ? publishedBoard(id) : undefined);

export async function bestMatch(search: string): Promise<Board | undefined> {
  return (catalogue && searchBoards(catalogue.boards, { search })[0]) ?? (await getBoards(supabase, { search, limit: 1 }))[0];
}
