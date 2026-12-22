import type { Opinion, VibeTag, WaveSize, WaveQuality, QuiverRole, FinSetup } from '../../types';
import { parseDecimal } from '../../utils/dims';

export type RateFlowStep =
  | 'rating'
  | 'vibe-check'
  | 'buy-again'
  | 'confirmation'
  | 'ride'
  | 'conditions'
  | 'nitty-gritty'
  | 'dimensions'
  | 'free-text'
  | 'done';

export interface RateFlowState {
  boardId: string;
  step: RateFlowStep;
  rating: number;
  vibeTag?: VibeTag;
  buyAgain?: boolean;
  speed?: number;
  manoeuvrability?: number;
  paddlePower?: number;
  waveSizes: WaveSize[];
  waveQualities: WaveQuality[];
  quiverRoles: QuiverRole[];
  finSetup: FinSetup[];
  boardLength?: string;
  boardWidth?: string;
  boardThickness?: string;
  boardVolume?: number;
  text?: string;
}

export function createInitialState(boardId: string): RateFlowState {
  return {
    boardId,
    step: 'rating',
    rating: 0,
    waveSizes: [],
    waveQualities: [],
    quiverRoles: [],
    finSetup: [],
  };
}

/** Prefill the flow with an opinion the user already posted. */
export function stateFromOpinion({ boardId, text, scores, tags }: Opinion): RateFlowState {
  const volume = tags.board_volume?.[0];
  return {
    boardId,
    step: 'rating',
    rating: scores.overall_rating ?? 0,
    vibeTag: tags.vibe_tag?.[0] as VibeTag | undefined,
    buyAgain: scores.buy_again == null ? undefined : scores.buy_again === 1,
    speed: scores.speed,
    manoeuvrability: scores.manoeuvrability,
    paddlePower: scores.paddle_power,
    waveSizes: (tags.wave_size ?? []) as WaveSize[],
    waveQualities: (tags.wave_quality ?? []) as WaveQuality[],
    quiverRoles: (tags.quiver_role ?? []) as QuiverRole[],
    finSetup: (tags.fin_setup ?? []) as FinSetup[],
    boardLength: tags.board_length?.[0],
    boardWidth: tags.board_width?.[0],
    boardThickness: tags.board_thickness?.[0],
    boardVolume: volume ? parseDecimal(volume) ?? undefined : undefined,
    text,
  };
}

export interface StepProps {
  state: RateFlowState;
  onUpdate: (updates: Partial<RateFlowState>) => void;
  onNext: () => void;
  onSkip?: () => void;
  onBack?: () => void;
  stepLabel?: string;
}
