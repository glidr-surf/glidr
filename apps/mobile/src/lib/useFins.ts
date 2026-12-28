import { useEffect, useMemo, useState } from 'react';
import { getFins, searchFins, type Fin, type FinSetup } from '@glidr/data';
import { useCatalogue, useIsCatalogueComing } from './catalogue';
import { onRefresh } from './load';
import { supabase } from './supabase';

const PAGE = 60;
const TYPING_PAUSE_MS = 120;

type Fins = { status: 'loading' | 'failed'; fins: Fin[] } | { status: 'ready'; fins: Fin[]; hasMore: boolean };

export function useFins({ search, setup, page = PAGE }: { search: string; setup?: FinSetup; page?: number }): Fins & { isExact: boolean; more: () => void } {
  const catalogue = useCatalogue();
  const canWait = useIsCatalogueComing() && !search && !setup;
  const question = `${search}/${setup}`;
  const [shown, setShown] = useState({ question, count: page });
  const count = shown.question === question ? shown.count : page;
  const here = useMemo(() => catalogue && searchFins(catalogue.fins, { search, setup }), [catalogue, question]);
  const knowsBetter = here !== null && (here.length > 0 || !search);
  const [there, setThere] = useState<Fins>({ status: 'loading', fins: [] });

  useEffect(() => {
    if (knowsBetter || canWait) return;
    let isCurrent = true;
    const load = () => getFins(supabase, { search, setup, limit: count }).then(
      (fins) => { if (isCurrent) setThere({ status: 'ready', fins, hasMore: fins.length === count }); },
      () => { if (isCurrent) setThere(({ fins }) => ({ status: 'failed', fins })); },
    );
    setThere(({ fins }) => ({ status: 'loading', fins }));
    const timer = setTimeout(() => void load(), search ? TYPING_PAUSE_MS : 0);
    const stop = onRefresh(() => void load());
    return () => { isCurrent = false; clearTimeout(timer); stop(); };
  }, [question, count, knowsBetter, canWait]);

  const more = () => setShown({ question, count: count + page });
  return knowsBetter ? { status: 'ready', fins: here.slice(0, count), hasMore: here.length > count, isExact: true, more } : { ...there, isExact: false, more };
}
