import type { BoardType, FinSetup, QuiverRole, VibeTag, WaveQuality, WaveSize } from '@glidr/data';

export const BOARD_TYPES: BoardType[] = ['FISH', 'SHORT', 'MID', 'LOG', 'ALT', 'GUN'];
export const QUIPS = ['Tap a star.', 'Binned it.', 'Meh.', 'Does the job.', 'Proper good. Would tell your mates.', 'The magic board.'];
export const VIBES: Record<VibeTag, string> = {
  'KOOK CANNON': 'Forgiving enough that even your mate who "surfs" can ride it.',
  'HIPSTER SLED': 'Hand-shaped by a bloke named after a tree. You ride it ironically. Sure you do.',
  'CORE LORD STICK': "You've surfed this break since before it had a car park.",
  "SOUL SURFER'S ENLIGHTENMENT": `You've said "it's all about the glide" without irony.`,
  'THE MIDLIFE GLIDE': 'You used to rip. Now you cruise. Your knees made the call.',
};
export const VIBE_TAGS = Object.keys(VIBES) as VibeTag[];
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
export const plural = (count: number, thing: string): string => `${count.toLocaleString('en-GB')} ${thing}${count === 1 ? '' : 's'}`;
export const callsign = (): string => {
  const names = ['SaltyFish', 'KookPatrol', 'BarrelDodger', 'SoupSipper', 'WaxedPoetic', 'FrothGrom', 'ReefRash', 'DawnPatrol', 'GromWrangler', 'PointBreakPete'];
  return `${names[Math.floor(Math.random() * names.length)]}_${Math.floor(Math.random() * 1000)}`;
};
