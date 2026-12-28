import type { Board } from '@glidr/data';

const { glidrBoard } = globalThis as { glidrBoard?: Board };
export const publishedBoard = (id: string): Board | undefined => (glidrBoard?.id === id ? glidrBoard : undefined);
