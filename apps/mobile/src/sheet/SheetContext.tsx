import { createContext, useContext } from 'react';
import type { Board, BoardType, Sizes, Surfer } from '@glidr/data';
import type { Draft } from '../lib/draft';
import type { Rating } from '../ui/Stars';
import type { FinChoice } from './PickFin';
import type { SafetyTarget } from './Safety';

export type Next = (user: Surfer, isNew: boolean) => void | Promise<void>;

export interface Narrowing { type?: BoardType; sizes: Sizes }

export type Sheet =
  | { step: 'find' }
  | { step: 'compare'; board: Board; side: 0 | 1 }
  | { step: 'add'; name: string; maker?: string; type?: BoardType; problem?: string }
  | { step: 'report' | 'block'; target: SafetyTarget }
  | { step: 'filter'; search: string; narrowing: Narrowing; onChange: (narrowing: Narrowing) => void }
  | { step: 'rate'; boardId: string; rating?: Rating; problem?: string; detail?: 'fins' }
  | { step: 'find-fin' }
  | { step: 'rate-fin'; fin: FinChoice; rating?: Rating; text?: string; problem?: string }
  | { step: 'done'; boardId: string }
  | { step: 'sign-in'; why: 'post' | 'return'; then: Next }
  | { step: 'settings' | 'size' };

interface SheetContextValue {
  open: (sheet: Sheet) => void;
  close: () => void;
  lockDismissal: (locked: boolean) => void;
  say: (message: string) => void;
  asMember: (action: Next) => Promise<void>;
  drafts: Map<string, Draft>;
}

export const SheetContext = createContext<SheetContextValue | null>(null);

export function useSheet(): SheetContextValue {
  const context = useContext(SheetContext);
  if (!context) throw new Error('useSheet must be used within SheetProvider');
  return context;
}
