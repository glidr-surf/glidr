export type BoardType = 'FISH' | 'LOG' | 'MID' | 'SHORT' | 'ALT' | 'GUN';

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

export type Owned = 'now' | 'before' | 'never';

export type FinSetup = 'SINGLE' | 'TWIN' | 'TRI' | 'QUAD' | '2+1' | 'FINLESS';

export type StockSize = [length: number, width: number, thickness: number, volume: number | null];

export type Ink = 'red' | 'blue' | 'yellow';

export interface Photo {
  url: string;
  ink: Ink;
}

export interface Board {
  id: string;
  pending?: boolean;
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
  constructions?: string[];
  sourceUrl?: string;
  rating: number;
  opinionCount: number;
  buyAgainPercent: number;
  controversy: number;
  verdict?: string;
}

export interface Opinion {
  id: string;
  boardId: string;
  userId: string;
  username: string;
  height?: string;
  weight?: string;
  text?: string;
  scores: Record<string, number>;
  tags: Record<string, string[]>;
  votes: number;
  myVote: 1 | -1 | 0;
  photo?: Photo;
  fin?: Pick<Fin, 'id' | 'maker' | 'name'>;
  owned: Owned;
  isMine: boolean;
  isMySize: boolean;
  isFollowed: boolean;
  createdAt: string;
}

export interface Fin {
  id: string;
  pending?: boolean;
  maker: string;
  name: string;
  setups: FinSetup[];
  systems: string[];
  sizes: string[];
  sourceUrl?: string;
  rating: number;
  opinionCount: number;
  riderCount: number;
  photo?: string;
}

export interface FinOpinion {
  id: string;
  userId: string;
  username: string;
  height?: string;
  weight?: string;
  rating: number;
  text?: string;
  isMine: boolean;
}

export interface FinPage {
  fin: Fin;
  opinions: FinOpinion[];
  boards: Board[];
}

export type Ride = 'speed' | 'manoeuvrability' | 'paddle_power';

export interface BoardFacts {
  buyAgain: { yes: number; asked: number };
  rides: Partial<Record<Ride, number[]>>;
  waves: Partial<Record<WaveSize, number>>;
  lengths: string[];
  fins: FinSetup[];
  roles: QuiverRole[];
  conditions: WaveQuality[];
}

export interface Video {
  youtube: string;
  critic: string;
  about: string;
  minutes: number;
}

export interface HomePage {
  highlights: { board: Board; best?: Opinion }[];
  picks: Board[];
  latest: { board: Board; opinion: Opinion }[];
}

export type Angle = 'bottom' | 'side';

export interface BoardPage {
  board: Board;
  angles: Partial<Record<Angle, string>>;
  facts: BoardFacts;
  favouriteFins: (Fin & { surfers: number })[];
  isWished: boolean;
  opinions: Opinion[];
  videos: Video[];
}

export interface ComparedBoard {
  board: Board;
  facts: BoardFacts;
  best?: Opinion;
  myRating?: number;
  wins: Ride[];
}

export interface Comparison {
  sides: [ComparedBoard, ComparedBoard];
  isCallable: boolean;
  averages: Record<Ride, (number | null)[] | null>;
  riddenBoth: { userId: string; username: string; height?: string; weight?: string; ratings: [number, number] }[];
  sameLitres?: { litres: number; sizes: StockSize[] };
}

export interface SurferPage {
  surfer: Surfer;
  isFollowed: boolean;
  magic: number;
  badges: Badge[];
  quiver: { board: Board; opinion: Opinion }[];
  wishlist: Board[];
}

export interface Surfer {
  id: string;
  username: string;
  height?: string;
  weight?: string;
  shareSize?: boolean;
}

export interface Shaper {
  id: string;
  name: string;
  location?: string;
  bio?: string;
  boardCount: number;
  avgRating: number;
  opinionCount: number;
}

export interface Badge {
  id: 'started' | 'corelord' | 'wordsmith' | 'enabler';
  name: string;
  how: string;
  count: number;
  target: number;
}

export interface SubmitOpinionInput {
  boardId: string;
  text?: string;
  scores: Record<string, number>;
  tags: Record<string, string[]>;
  keepRest?: boolean;
  owned?: Owned;
}

