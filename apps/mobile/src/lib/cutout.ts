import { requireOptionalNativeModule } from 'expo';
import type { Ink } from '@glidr/data';

export type Cutout = { ok: true; uri: string; ink: Ink } | { ok: false; why: 'edge' | 'shape' | 'none' };

const native = requireOptionalNativeModule<{ isSupported: boolean; cut: (uri: string) => Promise<Cutout> }>('BoardCutout');

export const canCutOut = native?.isSupported ?? false;

export function cutOut(uri: string): Promise<Cutout> {
  return native!.cut(uri);
}
