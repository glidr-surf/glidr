import { useEffect, useState } from 'react';
import { getBoards } from '@glidr/data';
import type { Board, BoardType } from '@glidr/data';
import { supabase } from './supabase';

/** Boards matching the words typed so far, searched in the database. An empty query gives the most talked about. */
export function useBoardSearch(search: string, type?: BoardType) {
  const [boards, setBoards] = useState<Board[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    let current = true;
    setLoading(true);
    // Wait for a pause in typing before asking.
    const timer = setTimeout(() => {
      getBoards(supabase, { search, type })
        .then((found) => { if (current) { setBoards(found); setError(false); } })
        .catch(() => { if (current) { setBoards([]); setError(true); } })
        .finally(() => { if (current) setLoading(false); });
    }, search ? 200 : 0);
    return () => { current = false; clearTimeout(timer); };
  }, [search, type]);

  return { boards, loading, error };
}
