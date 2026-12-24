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

export const fonts = {
  display: 'BebasNeue_400Regular',
  regular: 'DMSans_400Regular',
  medium: 'DMSans_500Medium',
  bold: 'DMSans_700Bold',
} as const;

export const PAD = 20;
export const PAGE = 1200;
export const TOUCH = 44;
export const BAR = 64;

export const textOn = (ink: Ink): string => (ink === 'yellow' ? colors.ink : colors.white);
