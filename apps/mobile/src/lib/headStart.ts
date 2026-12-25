import { useEffect } from 'react';
import { getReady, type Source } from './load';
import { boardPage, comparison, finPage, surferPage } from './pages';

const PAGES: Record<string, (id: string, reader?: string) => Source<unknown>> = { board: boardPage, compare: comparison, fin: finPage, surfer: surferPage };

export function useHeadStart(reader?: string): void {
  useEffect(() => {
    if (typeof document.addEventListener !== 'function') return;
    const prepare = ({ type, pointerType, target }: PointerEvent) => {
      if (type === 'pointerover' && pointerType !== 'mouse') return;
      const [, kind = '', id] = (target as Element).closest('a[href]')?.getAttribute('href')?.split('/') ?? [];
      const page = PAGES[kind];
      if (page && id) getReady(page(id, reader));
    };
    document.addEventListener('pointerdown', prepare, true);
    document.addEventListener('pointerover', prepare, true);
    return () => {
      document.removeEventListener('pointerdown', prepare, true);
      document.removeEventListener('pointerover', prepare, true);
    };
  }, [reader]);
}
