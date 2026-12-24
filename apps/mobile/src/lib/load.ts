import { useCallback, useEffect, useRef, useState, type DependencyList } from 'react';

export type Loaded<T> = { status: 'loading' } | { status: 'failed'; retry: () => void } | { status: 'ready'; data: T };

const screens = new Set<() => void>();

export function refreshScreens(): void {
  for (const refresh of screens) refresh();
}

export function onRefresh(refresh: () => void): () => void {
  screens.add(refresh);
  return () => { screens.delete(refresh); };
}

export function useLoad<T>(load: () => Promise<T>, deps: DependencyList): Loaded<T> {
  const [state, setState] = useState<Loaded<T>>({ status: 'loading' });
  const latest = useRef(0);

  const run = useCallback((showProgress: boolean) => {
    const attempt = ++latest.current;
    if (showProgress) setState({ status: 'loading' });
    load().then(
      (data) => { if (attempt === latest.current) setState({ status: 'ready', data }); },
      () => {
        if (attempt === latest.current) setState((now) => (now.status === 'ready' ? now : { status: 'failed', retry: () => run(true) }));
      },
    );
  }, deps);

  useEffect(() => {
    run(true);
    const stop = onRefresh(() => run(false));
    return () => {
      latest.current++;
      stop();
    };
  }, [run]);

  return state;
}
