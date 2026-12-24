import type { Ink } from '@glidr/data';

export const colors = {
  paper: '#F2E6CE',
  ink: '#1A1714',
  mid: '#6A5A40',
  line: '#D8C8A8',
  well: '#EADCBF',
  red: '#E8432A',
  yellow: '#FFD000',
  blue: '#2A5CA8',
  white: '#FFFFFF',
  blank: '#FBF6EA',
  veil: 'rgba(26,23,20,0.55)',
} as const;

export const text = { tiny: 13, small: 14, body: 17, large: 19, title: 22 } as const;
export const display = { s: 21, m: 26, l: 40, xl: 58, xxl: 104 } as const;
export const icon = { xs: 14, s: 18, m: 22, l: 32, xl: 44 } as const;
export const space = [2, 4, 8, 12, 16, 20, 28, 40, 56] as const;
export const radius = { well: 12, sheet: 20, round: 999 } as const;
export const stroke = { rule: 1, ink: 1.5, on: 2 } as const;

export type TextSize = keyof typeof text;
export type DisplaySize = keyof typeof display;
export type IconSize = keyof typeof icon;

export const fonts = {
  display: 'BebasNeue_400Regular',
  regular: 'DMSans_400Regular',
  medium: 'DMSans_500Medium',
  bold: 'DMSans_700Bold',
} as const;

export const PAD = 20;
export const PAGE = 1200;
export const TOUCH = 44;
export const TALL = 52;
export const BAR = 64;

export const textOn = (ink: Ink): string => (ink === 'yellow' ? colors.ink : colors.white);
