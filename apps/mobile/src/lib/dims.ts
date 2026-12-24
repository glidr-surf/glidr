import type { Board, StockSize } from '@glidr/data';

const FRACTIONS: Record<string, string> = {
  '1/2': '½', '1/4': '¼', '3/4': '¾', '1/8': '⅛', '3/8': '⅜', '5/8': '⅝', '7/8': '⅞',
};
const DECIMALS = Object.fromEntries(Object.entries(FRACTIONS).map(([text, glyph]) => {
  const [top, bottom] = text.split('/').map(Number);
  return [glyph, top / bottom];
}));
const TYPICAL_LENGTH = { LOG: 112, MID: 84, FISH: 67, GUN: 100, SHORT: 71, ALT: 71 };

export interface Dims {
  length?: number;
  width?: number;
  thickness?: number;
  volume?: number;
}

export function inches(value: number): string {
  let whole = Math.floor(value + 1e-6);
  let top = Math.round((value - whole) * 16);
  let bottom = 16;
  if (top === 16) { whole++; top = 0; }
  while (top && top % 2 === 0) { top /= 2; bottom /= 2; }
  return [whole || !top ? whole : '', top ? `${top}/${bottom}` : ''].filter((part) => part !== '').join(' ');
}

export const fraction = (value: number): string => inches(value).replace(/ ?(\d+\/\d+)$/, (all, part) => FRACTIONS[part] ?? all);

export const feet = (length: number): string => `${Math.floor(length / 12)}'${fraction(length % 12)}`;

export function describe({ length, width, thickness, volume }: Dims): string {
  const outline = [length && feet(length), width && fraction(width), thickness && fraction(thickness)].filter(Boolean).join(' × ');
  return [outline, volume && `${volume} L`].filter(Boolean).join(' · ');
}

export const asDims = ([length, width, thickness, volume]: StockSize): Dims => ({ length, width, thickness, volume: volume ?? undefined });

export function parseDims(text: string): Dims {
  const number = (part: string) => part.trim()
    .replace(/[½¼¾⅛⅜⅝⅞]/g, (glyph) => ` ${DECIMALS[glyph]}`)
    .split(/[\s"”]+/).filter(Boolean)
    .reduce((sum, piece) => {
      const [top, bottom = 1] = piece.split('/').map(Number);
      return sum + top / bottom;
    }, 0);

  const dims: Dims = {};
  const litres = text.match(/([\d.]+)\s*l\b/i);
  const parts = text.replace(litres?.[0] ?? '', '').split(/[x×]/i).map((part) => part.replace(/[,·]/g, ' ').trim()).filter(Boolean);
  if (litres) dims.volume = Number(litres[1]);
  const length = parts[0]?.match(/(\d+)\s*['’]\s*(.*)/);
  if (length) {
    dims.length = Number(length[1]) * 12 + number(length[2]);
    parts.shift();
  }
  if (parts[0]) dims.width = number(parts[0]);
  if (parts[1]) dims.thickness = number(parts[1]);
  return Object.values(dims).every((value) => value > 0) ? dims : {};
}

export function range(board: Board, part: 0 | 3, format: (value: number) => string): string {
  const values = (board.stockSizes ?? []).flatMap((size) => size[part] ?? []);
  if (values.length === 0) return '';
  const [low, high] = [Math.min(...values), Math.max(...values)];
  return low === high ? format(low) : `${format(low)} to ${format(high)}`;
}

export const drawnLength = ({ length, type }: Pick<Board, 'length' | 'type'>): number => length ?? TYPICAL_LENGTH[type];
