import { useCallback, useEffect, useRef, useState } from 'react';
import { readDisk, writeDisk } from './disk';

export type Loaded<T> = { status: 'loading' } | { status: 'failed'; retry: () => void } | { status: 'ready'; data: T };
export interface Source<T> { key: string; load: () => Promise<T>; keeps?: boolean }

const JUST_NOW_MS = 5_000;

const answers = new Map<string, { data: unknown; at: number }>();
const asked = new Map<string, Promise<unknown>>();
const screens = new Set<() => void>();

export function refreshScreens(): void {
  answers.clear();
  asked.clear();
  for (const refresh of screens) refresh();
}

export function onRefresh(refresh: () => void): () => void {
  screens.add(refresh);
  return () => { screens.delete(refresh); };
}

export function lastKnown<T>({ key, keeps }: Source<T>): T | undefined {
  return (answers.get(key)?.data ?? (keeps ? readDisk(key) : undefined)) as T | undefined;
}

export function ask<T>({ key, load, keeps }: Source<T>, { within = 0 } = {}): Promise<T> {
  const known = answers.get(key);
  if (known && Date.now() - known.at < within) return Promise.resolve(known.data as T);
  const waiting = asked.get(key);
  if (waiting) return waiting as Promise<T>;
  const request: Promise<T> = load().then((data) => {
    if (asked.get(key) === request) {
      answers.set(key, { data, at: Date.now() });
      if (keeps) writeDisk(key, data);
    }
    return data;
  }).finally(() => { if (asked.get(key) === request) asked.delete(key); });
  asked.set(key, request);
  return request;
}

export function getReady<T>(source: Source<T>): void {
  ask(source, { within: JUST_NOW_MS }).catch(() => undefined);
}

export function useLoad<T>(source: Source<T>): Loaded<T> {
  const { key } = source;
  const now = useRef(source);
  now.current = source;
  const start = (): Loaded<T> => {
    const data = lastKnown(source);
    return data == null ? { status: 'loading' } : { status: 'ready', data };
  };
  const [state, setState] = useState(() => ({ key, loaded: start() }));

  const run = useCallback((within: number) => {
    ask(now.current, { within }).then(
      (data) => { if (now.current.key === key) setState({ key, loaded: { status: 'ready', data } }); },
      () => {
        if (now.current.key !== key) return;
        setState((before) => (before.key === key && before.loaded.status === 'ready' ? before : {
          key, loaded: { status: 'failed', retry: () => { setState({ key, loaded: { status: 'loading' } }); run(0); } },
        }));
      },
    );
  }, [key]);

  useEffect(() => {
    setState((before) => (before.key === key ? before : { key, loaded: start() }));
    run(JUST_NOW_MS);
    return onRefresh(() => run(0));
  }, [run]);

  return state.key === key ? state.loaded : start();
}
