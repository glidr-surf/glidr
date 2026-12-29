import type { Ink } from '@glidr/data';

export const light = {
  paper: '#FFFFFF',
  ink: '#0E1F1D',
  mid: '#5B6B68',
  faint: '#A1AEAB',
  line: '#E1EAE7',
  well: '#EEF5F3',
  raised: '#FFFFFF',
  brand: '#0B7469',
  brandSoft: '#DCF1EC',
  red: '#C8321D',
  yellow: '#FFCE1F',
  blue: '#2A5CA8',
  posterRed: '#D93A22',
  posterBlue: '#2A5CA8',
  deep: '#0E1F1D',
  white: '#FFFFFF',
  blank: '#FFFFFF',
  veil: 'rgba(14,31,29,0.45)',
} as const;

type Palette = Record<keyof typeof light, string>;

export const dark: Palette = {
  ...light,
  paper: '#0C1716',
  ink: '#F1F8F6',
  mid: '#B0C3BF',
  faint: '#839A95',
  line: '#314744',
  well: '#1A2B29',
  raised: '#243836',
  brand: '#5DDBBF',
  brandSoft: '#173F39',
  red: '#FF826E',
  blue: '#86B6FF',
  veil: 'rgba(0,8,7,0.68)',
};

export const colors: Palette = typeof document === 'undefined' || !document.documentElement ? light :
  Object.fromEntries(Object.keys(light).map((name) => [name, `var(--${name})`])) as Palette;

export const posters = { red: colors.posterRed, yellow: colors.yellow, blue: colors.posterBlue };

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

export const floating = { boxShadow: '0 1px 2px rgba(14,31,29,0.06), 0 8px 24px rgba(14,31,29,0.10)' } as const;
export const resting = { boxShadow: '0 1px 3px rgba(14,31,29,0.14)' } as const;
export const moves = { transitionDuration: '160ms', transitionTimingFunction: 'cubic-bezier(.2,.8,.2,1)' } as const;

export const textOn = (ink: Ink): string => (ink === 'yellow' ? colors.deep : colors.white);
