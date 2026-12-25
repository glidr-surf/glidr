import { useEffect, useState } from 'react';
import { getFins, type Fin, type FinSetup } from '@glidr/data';
import { onRefresh } from './load';
import { supabase } from './supabase';

const PAGE = 60;
const TYPING_PAUSE_MS = 200;

type Fins = { status: 'loading' | 'failed'; fins: Fin[] } | { status: 'ready'; fins: Fin[]; hasMore: boolean };

export function useFins({ search, setup }: { search: string; setup?: FinSetup }): Fins & { more: () => void } {
  const [state, setState] = useState<Fins>({ status: 'loading', fins: [] });
  const [limit, setLimit] = useState(PAGE);

  useEffect(() => setLimit(PAGE), [search, setup]);
  useEffect(() => {
    let isCurrent = true;
    const load = () => getFins(supabase, { search, setup, limit }).then(
      (fins) => { if (isCurrent) setState({ status: 'ready', fins, hasMore: fins.length === limit }); },
      () => { if (isCurrent) setState(({ fins }) => ({ status: 'failed', fins })); },
    );
    setState(({ fins }) => ({ status: 'loading', fins }));
    const timer = setTimeout(() => void load(), search ? TYPING_PAUSE_MS : 0);
    const stop = onRefresh(() => void load());
    return () => { isCurrent = false; clearTimeout(timer); stop(); };
  }, [search, setup, limit]);

  return { ...state, more: () => setLimit(limit + PAGE) };
}
