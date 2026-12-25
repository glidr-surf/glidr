import type { Measure, Sizes, Span } from '@glidr/data';
import { feet, fraction } from './dims';

export interface Scale { measure: Measure; name: string; low: number; high: number; step: number; say: (value: number) => string; unit: string }

export const SCALES: Scale[] = [
  { measure: 'length', name: 'Length', low: 60, high: 120, step: 1, say: feet, unit: '' },
  { measure: 'volume', name: 'Volume', low: 20, high: 80, step: 1, say: String, unit: ' L' },
  { measure: 'width', name: 'Width', low: 17, high: 24, step: 0.25, say: fraction, unit: '"' },
  { measure: 'thickness', name: 'Thickness', low: 2, high: 3.5, step: 0.125, say: fraction, unit: '"' },
];

export function describeSpan({ say, unit }: Scale, { from, to }: Span): string {
  if (from !== undefined && to !== undefined) return `${from === to ? '' : `${say(from)} to `}${say(to)}${unit}`;
  if (from !== undefined) return `${say(from)}${unit} and up`;
  return to === undefined ? 'Any' : `Up to ${say(to)}${unit}`;
}

export const describeSizes = (sizes: Sizes): string =>
  SCALES.flatMap((scale) => { const span = sizes[scale.measure]; return span ? describeSpan(scale, span) : []; }).join(' · ');
