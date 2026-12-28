import { useEffect, useRef, useState } from 'react';
import { getHomePage, type HomePage } from '@glidr/data';
import { ask, lastKnown, onRefresh, type Source } from './load';
import { publishedHome } from './published';
import { supabase } from './supabase';

export type Home = { status: 'loading' | 'failed' } | { status: 'ready'; data: HomePage };

let seed = (globalThis as { glidrSeed?: string }).glidrSeed ?? String(Math.random());
const next = (): Source<HomePage> => ({ key: 'lineup', load: () => { const now = seed; seed = String(Math.random()); return getHomePage(supabase, now); }, keeps: true });

export function useHome(): Home & { shuffle: () => void } {
  const [home, setHome] = useState<Home>(() => { const data = lastKnown(next()) ?? publishedHome; return data ? { status: 'ready', data } : { status: 'loading' }; });
  const upcoming = useRef<HomePage | undefined>(undefined);

  const fetchNext = () => ask(next()).then(
    (fresh) => {
      upcoming.current = fresh;
      setHome((now) => (now.status === 'ready' ? { status: 'ready', data: { ...now.data, latest: fresh.latest } } : { status: 'ready', data: fresh }));
    },
    () => setHome((now) => (now.status === 'ready' ? now : { status: 'failed' })),
  );

  useEffect(() => {
    void fetchNext();
    return onRefresh(() => void fetchNext());
  }, []);

  const shuffle = () => {
    if (upcoming.current) setHome({ status: 'ready', data: upcoming.current });
    void fetchNext();
  };
  return { ...home, shuffle };
}
