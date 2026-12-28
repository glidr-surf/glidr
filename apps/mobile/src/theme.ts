import type { Ink } from '@glidr/data';

export const colors = {
  paper: '#FFFFFF',
  ink: '#121110',
  mid: '#6B6760',
  faint: '#AAA69F',
  line: '#E8E6E1',
  well: '#F4F3F0',
  red: '#D93A22',
  yellow: '#FFCE1F',
  blue: '#2A5CA8',
  white: '#FFFFFF',
  blank: '#FFFFFF',
  veil: 'rgba(18,17,16,0.45)',
} as const;

export const text = { tiny: 13, small: 15, body: 17, title: 22, page: 28 } as const;
export const display = { s: 40, m: 48, l: 64, xl: 88 } as const;
export const icon = { xs: 14, s: 18, m: 22, l: 32, xl: 44 } as const;
export const space = [2, 4, 8, 12, 16, 20, 24, 32, 48, 64] as const;
export const radius = { well: 12, card: 20, poster: 28, round: 999 } as const;
export const stroke = { rule: 1, ink: 1.5, on: 2 } as const;

export type TextSize = keyof typeof text;
export type DisplaySize = keyof typeof display;
export type IconSize = keyof typeof icon;

export const fonts = {
  display: 'BebasNeue_400Regular',
  regular: 'DMSans_400Regular',
  strong: 'DMSans_600SemiBold',
  bold: 'DMSans_700Bold',
} as const;

export const PAD = 20;
export const PAGE = 1160;
export const TOUCH = 44;
export const TALL = 52;
export const CHIP = 36;
export const BAR = 64;

export const floating = { boxShadow: '0 1px 2px rgba(18,17,16,0.06), 0 8px 24px rgba(18,17,16,0.10)' } as const;
export const resting = { boxShadow: '0 1px 3px rgba(18,17,16,0.14)' } as const;
export const moves = { transitionDuration: '160ms', transitionTimingFunction: 'cubic-bezier(.2,.8,.2,1)' } as const;

export const textOn = (ink: Ink): string => (ink === 'yellow' ? colors.ink : colors.white);
