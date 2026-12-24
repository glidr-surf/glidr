export type BoardType = 'FISH' | 'LOG' | 'MID' | 'SHORT' | 'ALT' | 'GUN';

export type VibeTag =
  | 'KOOK CANNON'
  | 'HIPSTER SLED'
  | 'CORE LORD STICK'
  | "SOUL SURFER'S ENLIGHTENMENT"
  | 'THE MIDLIFE GLIDE';

export type WaveSize =
  | 'ANKLE BITERS'
  | 'WAIST-CHEST'
  | 'HEAD HIGH'
  | 'OVERHEAD'
  | 'DOUBLE OVERHEAD'
  | 'THE EDDIE';

export type WaveQuality =
  | 'TUESDAY SLOP'
  | 'AVERAGE DAY'
  | 'FUN ONES'
  | 'PROPER WAVES'
  | 'GREEN ROOMS';

export type QuiverRole =
  | 'DAILY DRIVER'
  | 'GROVELLER'
  | "WHEN IT'S PUMPING"
  | 'TRAVEL STICK'
  | 'FROTH MACHINE'
  | 'GARAGE ART';

export type FinSetup = 'SINGLE' | 'TWIN' | 'TRI' | 'QUAD' | '2+1' | 'FINLESS';

export type StockSize = [length: number, width: number, thickness: number, volume: number | null];

export type Ink = 'red' | 'blue' | 'yellow';

export interface Photo {
  url: string;
  ink: Ink;
}

export interface Board {
  id: string;
  name: string;
  shaper: string;
  shaperId: string;
  type: BoardType;
  photo?: Photo & { by?: { id: string; username: string } };
  length?: number;
  width?: number;
  thickness?: number;
  volume?: number;
  stockSizes?: StockSize[];
  sourceUrl?: string;
  rating: number;
  opinionCount: number;
  buyAgainPercent: number;
  topVibeTag?: VibeTag;
  verdict?: string;
}

export interface Opinion {
  id: string;
  boardId: string;
  userId: string;
  username: string;
  userHeight?: string;
  userWeight?: string;
  text?: string;
  scores: Record<string, number>;
  tags: Record<string, string[]>;
  upvotes: number;
  downvotes: number;
  createdAt: string;
  photo?: Photo;
}

export interface User {
  id: string;
  username: string;
  height?: string;
  weight?: string;
  createdAt: string;
  opinionCount: number;
  magicBoardCount: number;
  followersCount: number;
  followingCount: number;
}

export interface Shaper {
  id: string;
  name: string;
  location?: string;
  bio?: string;
  boardCount: number;
  avgRating: number;
  opinionCount: number;
  topVibeTag?: VibeTag;
}

export type BadgeId =
  | 'kooks-getting-started'
  | 'wannabe-corelord'
  | 'wordsmith'
  | 'serial-enabler';

export interface Badge {
  id: BadgeId;
  name: string;
  description: string;
  howToEarn: string;
  earned: boolean;
  progress?: number;
  target?: number;
}
export interface SubmitOpinionInput {
  boardId: string;
  text?: string;
  scores: Record<string, number>;
  tags: Record<string, string[]>;
}

export interface SubmitBoardInput {
  name: string;
  shaperId: string;
  type: BoardType;
  length?: number;
  width?: number;
  thickness?: number;
  volume?: number;
}

export interface SubmitShaperInput {
  name: string;
  location?: string;
  bio?: string;
}

export interface CreateProfileInput {
  id: string;
  username: string;
  height?: string;
  weight?: string;
}
