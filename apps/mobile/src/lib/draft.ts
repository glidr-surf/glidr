import {
  addFin, removePhoto, savePhoto, submitOpinion,
  type Board, type FinSetup, type Ink, type Opinion, type Owned, type Photo, type QuiverRole, type WaveQuality, type WaveSize,
} from '@glidr/data';
import type { FinChoice } from '../sheet/PickFin';
import type { Rating } from '../ui/Stars';
import { feet, inches, parseDims } from './dims';
import { refreshEverything } from './catalogue';
import { ask } from './load';
import { boardPage } from './pages';
import { supabase } from './supabase';
import { releasePhoto } from './photoUrls';

const MINUTE_MS = 60_000;

export type DraftPhoto = { kind: 'none' | 'removed' } | { kind: 'saved'; photo: Photo } | { kind: 'new'; uri: string; ink: Ink };

export interface Draft {
  rating?: Rating;
  buyAgain?: boolean;
  owned?: Owned;
  text: string;
  photo: DraftPhoto;
  ride: Record<string, number>;
  waveSizes: WaveSize[];
  waveQualities: WaveQuality[];
  fins: FinSetup[];
  favouriteFin?: FinChoice;
  roles: QuiverRole[];
  dims: string;
  construction?: string;
}

export const BLANK: Draft = { text: '', photo: { kind: 'none' }, ride: {}, waveSizes: [], waveQualities: [], fins: [], roles: [], dims: '' };

export function draftFrom({ scores: { overall_rating, buy_again, ...ride }, tags, text, photo, fin, owned }: Opinion): Draft {
  const outline = [tags.board_length, tags.board_width, tags.board_thickness].flatMap((tag) => tag?.[0] ?? []).join(' x ');
  return {
    rating: overall_rating as Rating,
    buyAgain: buy_again === undefined ? undefined : buy_again === 1,
    owned,
    text: text ?? '',
    photo: photo ? { kind: 'saved', photo } : { kind: 'none' },
    ride,
    waveSizes: (tags.wave_size ?? []) as WaveSize[],
    waveQualities: (tags.wave_quality ?? []) as WaveQuality[],
    fins: (tags.fin_setup ?? []) as FinSetup[],
    favouriteFin: fin,
    roles: (tags.quiver_role ?? []) as QuiverRole[],
    dims: [outline, tags.board_volume?.[0]].filter(Boolean).join(', '),
    construction: tags.construction?.[0],
  };
}

export async function myOpinion(boardId: string, userId: string): Promise<Opinion | undefined> {
  return (await ask(boardPage(boardId, userId), { within: MINUTE_MS }))?.opinions.find(({ isMine }) => isMine);
}

export async function postDraft(board: Board, draft: Draft, { keepRest = false } = {}): Promise<void> {
  const { length, width, thickness, volume } = parseDims(draft.dims);
  const construction = draft.construction?.trim();
  const fin = draft.favouriteFin && (draft.favouriteFin.id ?? await addFin(supabase, draft.favouriteFin));
  const opinionId = await submitOpinion(supabase, {
    boardId: board.id,
    keepRest,
    owned: draft.owned,
    text: draft.text.trim() || undefined,
    scores: {
      overall_rating: draft.rating!,
      ...(draft.buyAgain !== undefined && { buy_again: draft.buyAgain ? 1 : 0 }),
      ...draft.ride,
    },
    tags: {
      wave_size: draft.waveSizes,
      wave_quality: draft.waveQualities,
      fin_setup: draft.fins,
      fin: fin ? [fin] : [],
      quiver_role: draft.roles,
      board_length: length ? [`${feet(length)}"`] : [],
      board_width: width ? [`${inches(width)}"`] : [],
      board_thickness: thickness ? [`${inches(thickness)}"`] : [],
      board_volume: volume ? [`${volume}L`] : [],
      ...(construction !== undefined && { construction: construction ? [construction] : [] }),
    },
  });
  if (!board.pending && draft.photo.kind === 'new') {
    await savePhoto(supabase, opinionId, { file: await (await fetch(draft.photo.uri)).blob(), ink: draft.photo.ink });
    releasePhoto(draft.photo.uri);
  }
  if (draft.photo.kind === 'removed') await removePhoto(supabase, opinionId);
  refreshEverything();
}
