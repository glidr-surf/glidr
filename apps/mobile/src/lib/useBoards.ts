import { useEffect, useRef, useState } from 'react';
import { getBoards, type Board, type BoardFilter } from '@glidr/data';
import { onRefresh } from './load';
import { supabase } from './supabase';

const PAGE = 60;
const TYPING_PAUSE_MS = 200;

type Boards = { status: 'loading' | 'failed'; boards: Board[] } | { status: 'ready' | 'loading-more'; boards: Board[]; hasMore: boolean };

export function useBoards({ search = '', type, sizes, sort }: Pick<BoardFilter, 'search' | 'type' | 'sizes' | 'sort'>) {
  const [state, setState] = useState<Boards>({ status: 'loading', boards: [] });
  const latest = useRef(0);
  const shown = useRef(PAGE);

  const load = async (before: Board[], limit: number) => {
    const attempt = ++latest.current;
    try {
      const page = await getBoards(supabase, { search, type, sizes, sort, offset: before.length, limit });
      if (attempt !== latest.current) return;
      const boards = [...before, ...page.filter(({ id }) => !before.some((board) => board.id === id))];
      shown.current = Math.max(PAGE, boards.length);
      setState({ status: 'ready', boards, hasMore: page.length === limit });
    } catch {
      if (attempt === latest.current) setState((now) => ({ status: 'failed', boards: now.boards }));
    }
  };

  useEffect(() => {
    setState((now) => ({ status: 'loading', boards: now.boards }));
    const timer = setTimeout(() => void load([], PAGE), search ? TYPING_PAUSE_MS : 0);
    const stop = onRefresh(() => void load([], shown.current));
    return () => { clearTimeout(timer); stop(); latest.current++; };
  }, [search, type, JSON.stringify(sizes), sort]);

  return {
    ...state,
    retry: () => { setState({ status: 'loading', boards: [] }); void load([], PAGE); },
    more: () => {
      if (state.status !== 'ready' || !state.hasMore) return;
      setState({ ...state, status: 'loading-more' });
      void load(state.boards, PAGE);
    },
  };
}
