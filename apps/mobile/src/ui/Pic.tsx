import { useState } from 'react';
import { View, type ViewStyle } from 'react-native';
import { Photo } from './Photo';
import Svg, { Path } from 'react-native-svg';
import type { Board, BoardType } from '@glidr/data';
import { colors } from '../theme';
import { drawnLength } from '../lib/dims';

const SHAPES: Record<BoardType, { nose: number; wide: number; tail: number; notch: number; width: number; pin?: boolean }> = {
  FISH: { nose: 0.34, wide: 0.42, tail: 0.62, notch: 26, width: 21 },
  LOG: { nose: 1.15, wide: 0.45, tail: 0.55, notch: 0, width: 23 },
  MID: { nose: 0.55, wide: 0.45, tail: 0.22, notch: 0, width: 21, pin: true },
  SHORT: { nose: 0.16, wide: 0.45, tail: 0.5, notch: 0, width: 19.5 },
  ALT: { nose: 0.6, wide: 0.4, tail: 0.5, notch: 14, width: 19.5 },
  GUN: { nose: 0.15, wide: 0.45, tail: 0.08, notch: 0, width: 19, pin: true },
};
const LONG = 300;
const LIFT = { shelf: [5, 6, 0.16], poster: [12, 16, 0.28] } as const;

export type Outline = Pick<Board, 'type' | 'length' | 'width'>;

export function lifted(lift: keyof typeof LIFT): ViewStyle {
  const [y, blur, opacity] = LIFT[lift];
  return { filter: `drop-shadow(0 0 0.6px rgba(14,31,29,0.35)) drop-shadow(0 ${y}px ${blur}px rgba(14,31,29,${opacity}))` };
}

export function Pic({ board, photo, height, lift = 'shelf' }: { board: Outline & Partial<Pick<Board, 'name' | 'shaper'>>; photo?: string; height: number; lift?: keyof typeof LIFT }) {
  const { width } = SHAPES[board.type];
  const half = (LONG * (board.width ?? width)) / drawnLength(board) / 2;
  const [loaded, setLoaded] = useState<{ url: string; ratio: number }>();
  const ready = loaded && loaded.url === photo;
  const centre = half + 3;
  const ratio = ready ? loaded.ratio : (2 * centre) / (LONG + 3);
  return (
    <View style={[{ height, width: height * ratio, maxWidth: '100%' }, lifted(lift)]}>
      {photo && <Photo url={photo} alt={lift === 'poster' && board.name ? `${board.name} surfboard by ${board.shaper}` : ''} eager={lift === 'poster'} ready={!!ready} onLoad={(ratio) => setLoaded({ url: photo, ratio })} />}
      {!ready && <OutlineDrawing centre={centre} half={half} shape={SHAPES[board.type]} />}
    </View>
  );
}

function OutlineDrawing({ centre, half, shape }: { centre: number; half: number; shape: typeof SHAPES[BoardType] }) {
  const { nose, wide, tail, notch, pin } = shape;
  const right = (share: number) => centre + half * share;
  const [hip, curve, end, low] = pin ? [0.8, 0.5, 0, 0.985] : [0.74, tail * 1.3, tail, 0.92];
  const outline = [
    `M${centre} 2`,
    `C${right(nose)} 2 ${right(1)} ${LONG * 0.16} ${right(1)} ${LONG * wide}`,
    `C${right(1)} ${LONG * hip} ${right(curve)} ${LONG * low} ${right(end)} ${LONG}`,
    notch ? `L${centre} ${LONG - notch}` : '',
    `L${right(-end)} ${LONG}`,
    `C${right(-curve)} ${LONG * low} ${right(-1)} ${LONG * hip} ${right(-1)} ${LONG * wide}`,
    `C${right(-1)} ${LONG * 0.16} ${right(-nose)} 2 ${centre} 2Z`,
  ].join(' ');

  return (
    <Svg width="100%" height="100%" viewBox={`0 0 ${2 * centre} ${LONG + 3}`}>
      <Path d={outline} fill={colors.blank} stroke={colors.faint} strokeWidth={2.5} strokeLinejoin="round" />
      <Path d={`M${centre} 2V${LONG - notch}`} stroke={colors.faint} strokeWidth={1.5} />
    </Svg>
  );
}
