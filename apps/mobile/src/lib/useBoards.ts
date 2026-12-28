import { useEffect, useMemo, useRef, useState } from 'react';
import { getBoards, searchBoards, type Board, type BoardFilter } from '@glidr/data';
import { useCatalogue, useIsCatalogueComing } from './catalogue';
import { onRefresh } from './load';
import { supabase } from './supabase';

const PAGE = 60;
const TYPING_PAUSE_MS = 120;

type Filter = Pick<BoardFilter, 'search' | 'type' | 'sizes' | 'sort'>;
type Boards = { status: 'loading' | 'failed'; boards: Board[] } | { status: 'ready' | 'loading-more'; boards: Board[]; hasMore: boolean; total?: number };

export function useBoards(filter: Filter): Boards & { retry: () => void; more: () => void } {
  const catalogue = useCatalogue();
  const isComing = useIsCatalogueComing();
  const question = JSON.stringify(filter);
  const here = useMemo(() => catalogue && searchBoards(catalogue.boards, filter), [catalogue, question]);
  const [shown, setShown] = useState({ question, count: PAGE });
  const count = shown.question === question ? shown.count : PAGE;
  const knowsBetter = here !== null && (here.length > 0 || !filter.search);
  const canWait = isComing && !filter.search && !filter.type && Object.keys(filter.sizes ?? {}).length === 0;
  const there = useServer(filter, question, !knowsBetter && !canWait);
  if (!knowsBetter) return there;
  return {
    status: 'ready', boards: here.slice(0, count), hasMore: here.length > count, total: here.length,
    retry: there.retry, more: () => setShown({ question, count: count + PAGE }),
  };
}

function useServer(filter: Filter, question: string, isNeeded: boolean) {
  const [state, setState] = useState<Boards>({ status: 'loading', boards: [] });
  const latest = useRef(0);
  const shown = useRef(PAGE);

  const load = async (before: Board[], limit: number) => {
    const attempt = ++latest.current;
    try {
      const page = await getBoards(supabase, { ...filter, offset: before.length, limit });
      if (attempt !== latest.current) return;
      const boards = [...before, ...page.filter(({ id }) => !before.some((board) => board.id === id))];
      shown.current = Math.max(PAGE, boards.length);
      setState({ status: 'ready', boards, hasMore: page.length === limit });
    } catch {
      if (attempt === latest.current) setState((now) => ({ status: 'failed', boards: now.boards }));
    }
  };

  useEffect(() => {
    if (!isNeeded) return;
    setState((now) => ({ status: 'loading', boards: now.boards }));
    const timer = setTimeout(() => void load([], PAGE), filter.search ? TYPING_PAUSE_MS : 0);
    const stop = onRefresh(() => void load([], shown.current));
    return () => { clearTimeout(timer); stop(); latest.current++; };
  }, [question, isNeeded]);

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
