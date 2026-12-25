import { useSyncExternalStore } from 'react';
import {
  getBoards, getCatalogue, openCatalogue, searchBoards,
  type Board, type Catalogue, type SavedCatalogue,
} from '@glidr/data';
import { readDisk, writeDisk } from './disk';
import { refreshScreens } from './load';
import { publishedBoard } from './published';
import { supabase } from './supabase';

const NAME = 'catalogue';
const STALE_MS = 10 * 60_000;

const saved = readDisk<SavedCatalogue>(NAME);
let version = saved?.version;
let catalogue: Catalogue | null = saved ? openCatalogue(supabase, saved) : null;
let checkedAt = 0;
const listeners = new Set<() => void>();

function show(next: Catalogue): void {
  catalogue = next;
  for (const listener of listeners) listener();
}

export async function refreshCatalogue(): Promise<void> {
  if (Date.now() - checkedAt < STALE_MS) return;
  checkedAt = Date.now();
  try {
    const news = await getCatalogue(supabase, version);
    if (!news) return;
    version = news.version;
    show(openCatalogue(supabase, news));
    writeDisk(NAME, news);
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

export const knownBoard = (id: string): Board | undefined => catalogue?.boards.find((board) => board.id === id);

export async function bestMatch(search: string): Promise<Board | undefined> {
  return (catalogue && searchBoards(catalogue.boards, { search })[0]) ?? (await getBoards(supabase, { search, limit: 1 }))[0];
}
