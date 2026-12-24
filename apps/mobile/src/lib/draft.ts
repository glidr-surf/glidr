import {
  getOpinions, removePhoto, savePhoto, submitOpinion,
  type FinSetup, type Ink, type Opinion, type Photo, type QuiverRole, type VibeTag, type WaveQuality, type WaveSize,
} from '@glidr/data';
import type { Rating } from '../ui/Stars';
import { feet, inches, parseDims } from './dims';
import { refreshScreens } from './load';
import { supabase } from './supabase';

export type DraftPhoto = { kind: 'none' | 'removed' } | { kind: 'saved'; photo: Photo } | { kind: 'new'; uri: string; ink: Ink };

export interface Draft {
  rating?: Rating;
  buyAgain?: boolean;
  text: string;
  photo: DraftPhoto;
  vibe?: VibeTag;
  ride: Record<string, number>;
  waveSizes: WaveSize[];
  waveQualities: WaveQuality[];
  fins: FinSetup[];
  roles: QuiverRole[];
  dims: string;
}

export const BLANK: Draft = { text: '', photo: { kind: 'none' }, ride: {}, waveSizes: [], waveQualities: [], fins: [], roles: [], dims: '' };

export function draftFrom({ scores: { overall_rating, buy_again, ...ride }, tags, text, photo }: Opinion): Draft {
  const outline = [tags.board_length, tags.board_width, tags.board_thickness].flatMap((tag) => tag?.[0] ?? []).join(' x ');
  return {
    rating: overall_rating as Rating,
    buyAgain: buy_again === undefined ? undefined : buy_again === 1,
    text: text ?? '',
    photo: photo ? { kind: 'saved', photo } : { kind: 'none' },
    vibe: tags.vibe_tag?.[0] as VibeTag | undefined,
    ride,
    waveSizes: (tags.wave_size ?? []) as WaveSize[],
    waveQualities: (tags.wave_quality ?? []) as WaveQuality[],
    fins: (tags.fin_setup ?? []) as FinSetup[],
    roles: (tags.quiver_role ?? []) as QuiverRole[],
    dims: [outline, tags.board_volume?.[0]].filter(Boolean).join(', '),
  };
}

export function mergeDrafts(old: Draft, draft: Draft): Draft {
  const filled = Object.entries(draft).filter(([, value]) =>
    value !== undefined && value !== '' && !(Array.isArray(value) && value.length === 0) && value.kind !== 'none');
  return { ...old, ...Object.fromEntries(filled), ride: { ...old.ride, ...draft.ride } };
}

export async function myOpinion(boardId: string, userId: string): Promise<Opinion | undefined> {
  return (await getOpinions(supabase, { boardId, userId, limit: 1 }))[0];
}

export async function postDraft(boardId: string, draft: Draft): Promise<void> {
  const { length, width, thickness, volume } = parseDims(draft.dims);
  const opinionId = await submitOpinion(supabase, {
    boardId,
    text: draft.text.trim() || undefined,
    scores: {
      overall_rating: draft.rating!,
      ...(draft.buyAgain !== undefined && { buy_again: draft.buyAgain ? 1 : 0 }),
      ...draft.ride,
    },
    tags: {
      vibe_tag: draft.vibe ? [draft.vibe] : [],
      wave_size: draft.waveSizes,
      wave_quality: draft.waveQualities,
      fin_setup: draft.fins,
      quiver_role: draft.roles,
      board_length: length ? [`${feet(length)}"`] : [],
      board_width: width ? [`${inches(width)}"`] : [],
      board_thickness: thickness ? [`${inches(thickness)}"`] : [],
      board_volume: volume ? [`${volume}L`] : [],
    },
  });
  if (draft.photo.kind === 'new') {
    await savePhoto(supabase, opinionId, { file: await (await fetch(draft.photo.uri)).blob(), ink: draft.photo.ink });
  }
  if (draft.photo.kind === 'removed') await removePhoto(supabase, opinionId);
  refreshScreens();
}
