import type { Board, HomePage } from '@glidr/data';

const { glidrHomes = [], glidrBoard } = globalThis as { glidrHomes?: HomePage[]; glidrBoard?: Board };

export const publishedHome: HomePage | undefined = glidrHomes[Math.floor(Math.random() * glidrHomes.length)];
export const publishedBoard = (id: string): Board | undefined => (glidrBoard?.id === id ? glidrBoard : undefined);
