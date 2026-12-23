import type { SubmitOpinionInput } from '@glidr/data';
import type { Board, Opinion, VibeTag, WaveSize, WaveQuality, QuiverRole, FinSetup } from '../../types';
import { formatInches, formatLength, parseDecimal, parseInches, parseLength } from '../../utils/dims';
import type { Dims } from '../DimensionFields';
import { RATINGS, type Rating } from '../StarRating';
import { WAVE_QUALITIES, WAVE_SIZES } from './ConditionsStep';
import { FIN_SETUPS, QUIVER_ROLES } from './NittyGrittyStep';
import { VIBE_TAGS } from './VibeCheckStep';

export interface DeepDive {
  speed?: number;
  manoeuvrability?: number;
  paddlePower?: number;
  waveSizes: WaveSize[];
  waveQualities: WaveQuality[];
  quiverRoles: QuiverRole[];
  finSetup: FinSetup[];
  dims: Dims;
  text?: string;
}

interface Draft extends DeepDive {
  rating?: Rating;
  vibeTag?: VibeTag;
}

interface Rated extends Draft {
  rating: Rating;
}

interface Answers extends Rated {
  buyAgain: boolean;
}

export const DEEP_DIVE = ['ride', 'conditions', 'nitty-gritty', 'dimensions', 'free-text'] as const;
export type DeepDiveStep = (typeof DEEP_DIVE)[number];

export type Question = { board: Board } & (
  | { step: 'rating'; answers: Draft }
  | { step: 'vibe-check'; answers: Rated }
  | { step: 'buy-again'; answers: Rated }
  | { step: 'confirmation' | 'sending'; answers: Answers; deepDiveDone: boolean }
  | { step: DeepDiveStep; answers: Answers }
);

export type RateFlow = { step: 'loading' } | { step: 'failed' } | Question;

export interface StepProps {
  answers: DeepDive;
  onUpdate: (updates: Partial<DeepDive>) => void;
  onNext: () => void;
  onBack: () => void;
  stepLabel: string;
}

export function draftFrom({ text, scores, tags }: Pick<Opinion, 'text' | 'scores' | 'tags'>): Draft {
  return {
    rating: RATINGS.find((rating) => rating === scores.overall_rating),
    vibeTag: VIBE_TAGS.find(({ tag }) => tags.vibe_tag?.includes(tag))?.tag,
    speed: scores.speed,
    manoeuvrability: scores.manoeuvrability,
    paddlePower: scores.paddle_power,
    waveSizes: WAVE_SIZES.filter((size) => tags.wave_size?.includes(size)),
    waveQualities: WAVE_QUALITIES.filter((quality) => tags.wave_quality?.includes(quality)),
    quiverRoles: QUIVER_ROLES.filter((role) => tags.quiver_role?.includes(role)),
    finSetup: FIN_SETUPS.filter((fin) => tags.fin_setup?.includes(fin)),
    dims: {
      length: tags.board_length ? parseLength(tags.board_length[0]) : null,
      width: tags.board_width ? parseInches(tags.board_width[0]) : null,
      thickness: tags.board_thickness ? parseInches(tags.board_thickness[0]) : null,
      volume: tags.board_volume ? parseDecimal(tags.board_volume[0]) : null,
    },
    text,
  };
}

export function opinionFrom(boardId: string, answers: Answers): SubmitOpinionInput {
  const { length, width, thickness, volume } = answers.dims;
  return {
    boardId,
    text: answers.text,
    scores: {
      overall_rating: answers.rating,
      buy_again: answers.buyAgain ? 1 : 0,
      ...(answers.speed != null && { speed: answers.speed }),
      ...(answers.manoeuvrability != null && { manoeuvrability: answers.manoeuvrability }),
      ...(answers.paddlePower != null && { paddle_power: answers.paddlePower }),
    },
    tags: {
      vibe_tag: answers.vibeTag ? [answers.vibeTag] : [],
      wave_size: answers.waveSizes,
      wave_quality: answers.waveQualities,
      quiver_role: answers.quiverRoles,
      fin_setup: answers.finSetup,
      board_length: length != null ? [formatLength(length)] : [],
      board_width: width != null ? [formatInches(width, 8)] : [],
      board_thickness: thickness != null ? [formatInches(thickness, 16)] : [],
      board_volume: volume != null ? [`${volume}L`] : [],
    },
  };
}
