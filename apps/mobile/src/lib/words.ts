import type { Board, BoardType, FinSetup, Owned, QuiverRole, WaveQuality, WaveSize } from '@glidr/data';

export const BOARD_TYPES: BoardType[] = ['FISH', 'SHORT', 'MID', 'LOG', 'ALT', 'GUN'];
export const QUIPS = ['Tap a star.', 'Binned it.', 'Meh.', 'Does the job.', 'Proper good. Would tell your mates.', 'The magic board.'];
export const FIN_QUIPS = ['Tap a star.', 'Ballast.', 'Slid out. Blamed the fins.', 'They stay in.', 'Proper drive.', 'Never taking them out.'];
export const RIDE = [
  { key: 'speed', name: 'Speed', low: 'Absolute bog', high: 'Absolutely flying', better: 'faster' },
  { key: 'manoeuvrability', name: 'Turning', low: 'Barge', high: 'Whippy as', better: 'looser' },
  { key: 'paddle_power', name: 'Paddling', low: 'Arm burner', high: 'Wave magnet', better: 'easier to paddle' },
] as const;
export const WAVE_SIZES: WaveSize[] = ['ANKLE BITERS', 'WAIST-CHEST', 'HEAD HIGH', 'OVERHEAD', 'DOUBLE OVERHEAD', 'THE EDDIE'];
export const WAVE_NAMES = ['Ankle', 'Waist', 'Head', 'Over', 'Double', 'Eddie'];
export const WAVE_QUALITIES: WaveQuality[] = ['TUESDAY SLOP', 'AVERAGE DAY', 'FUN ONES', 'PROPER WAVES', 'GREEN ROOMS'];
export const FINS: FinSetup[] = ['SINGLE', 'TWIN', 'TRI', 'QUAD', '2+1', 'FINLESS'];
export const ROLES: QuiverRole[] = ['DAILY DRIVER', 'GROVELLER', "WHEN IT'S PUMPING", 'TRAVEL STICK', 'FROTH MACHINE', 'GARAGE ART'];

export const sentence = (shout: string): string =>
  shout.charAt(0) + shout.slice(1).toLowerCase().replace(/\beddie\b/, 'Eddie');
const QUOTE = 130;
export function quoted(text: string): string {
  const whole = text.match(new RegExp(`^.{1,${QUOTE}}[.!?](?=\\s|$)`, 's'))?.[0];
  if (whole) return `“${whole}”`;
  return text.length <= QUOTE ? `“${text}”` : `“${text.slice(0, QUOTE).replace(/\s+\S*$/, '')}…”`;
}
export const plural = (count: number, thing: string): string => `${count.toLocaleString('en-GB')} ${thing}${count === 1 ? '' : 's'}`;
export const OWNED: { value: Owned; label: string }[] = [
  { value: 'now', label: 'Have it' },
  { value: 'before', label: 'Sold it' },
  { value: 'never', label: 'Tried it' },
];
export function boardTitle({ name, shaper, opinionCount, stockSizes }: Pick<Board, 'name' | 'shaper' | 'opinionCount' | 'stockSizes'>): string {
  const has = [opinionCount > 0 && 'reviews', stockSizes?.length && 'sizes and volume'].filter(Boolean).join(', ');
  return `${name} by ${shaper}${has && `: ${has}`}`;
}
