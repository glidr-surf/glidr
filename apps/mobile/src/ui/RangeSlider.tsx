import { useRef, useState } from 'react';
import { PanResponder, StyleSheet, View, type ViewProps } from 'react-native';
import type { Span } from '@glidr/data';
import { describeSpan, type Scale } from '../lib/sizes';
import { colors, floating, radius, stroke, TOUCH } from '../theme';
import { T } from './T';

const THUMB = 28;
const STEPS_FOR_KEY: Record<string, number> = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 };

export function RangeSlider({ scale, value, onChange }: { scale: Scale; value: Span; onChange: (value: Span) => void }) {
  const [width, setWidth] = useState(0);
  const [held, setHeld] = useState<Span | null>(null);
  const { from, to } = held ?? value;
  const { low, high } = scale;
  const left = from ?? low;
  const right = to ?? high;
  const at = (point: number) => ((point - low) / (high - low)) * width;
  const spanWith = (end: 'from' | 'to', point: number): Span => (end === 'from'
    ? { from: point <= low ? undefined : Math.min(point, right), to }
    : { from, to: point >= high ? undefined : Math.max(point, left) });

  const thumb = (end: 'from' | 'to', point: number) => (
    <Thumb
      key={end}
      scale={scale}
      end={end}
      point={point}
      isPicked={(end === 'from' ? from : to) !== undefined}
      x={at(point)}
      perPixel={width ? (high - low) / width : 0}
      onMove={(next) => setHeld(spanWith(end, next))}
      onDrop={(next) => { setHeld(null); onChange(spanWith(end, next)); }}
    />
  );
  const thumbs = [thumb('from', left), thumb('to', right)];

  return (
    <View>
      <View style={styles.head}>
        <T weight="strong" style={{ flex: 1 }}>{scale.name}</T>
        <T testID={`span-${scale.measure}`} color={from === undefined && to === undefined ? colors.mid : colors.ink}>{describeSpan(scale, { from, to })}</T>
      </View>
      <View style={styles.lane}>
        <View style={styles.track} onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}>
          <View style={[styles.line, { backgroundColor: colors.line }]} />
          <View style={[styles.line, { backgroundColor: colors.brand, left: at(left), width: at(right) - at(left) }]} />
          {left > (low + high) / 2 ? thumbs.reverse() : thumbs}
        </View>
      </View>
    </View>
  );
}

function Thumb(props: {
  scale: Scale; end: 'from' | 'to'; point: number; isPicked: boolean; x: number; perPixel: number; onMove: (point: number) => void; onDrop: (point: number) => void;
}) {
  const { scale, end, point, isPicked, x } = props;
  const latest = useRef(props);
  latest.current = props;
  const start = useRef(point);

  const [pan] = useState(() => {
    const landing = (dx: number) => {
      const { scale: { low, high, step }, perPixel } = latest.current;
      return Math.min(high, Math.max(low, Math.round((start.current + dx * perPixel) / step) * step));
    };
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => { start.current = latest.current.point; },
      onPanResponderMove: (_event, { dx }) => latest.current.onMove(landing(dx)),
      onPanResponderRelease: (_event, { dx }) => latest.current.onDrop(landing(dx)),
      onPanResponderTerminate: (_event, { dx }) => latest.current.onDrop(landing(dx)),
    });
  });

  const keys = {
    tabIndex: 0,
    onKeyDown: (event: { nativeEvent: { key: string }; preventDefault?: () => void }) => {
      const steps = STEPS_FOR_KEY[event.nativeEvent.key];
      if (!steps) return;
      event.preventDefault?.();
      props.onDrop(Math.min(scale.high, Math.max(scale.low, point + steps * scale.step)));
    },
  } as ViewProps;

  return (
    <View
      testID={`${scale.measure}-${end}`}
      role="slider"
      aria-label={`${scale.name} ${end}`}
      aria-valuemin={scale.low}
      aria-valuemax={scale.high}
      aria-valuenow={point}
      aria-valuetext={`${scale.say(point)}${scale.unit}`}
      {...pan.panHandlers}
      {...keys}
      style={[styles.grip, { left: x - TOUCH / 2 }]}
    >
      <View style={[styles.thumb, isPicked && styles.picked]} />
    </View>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center' },
  lane: { height: TOUCH, paddingHorizontal: THUMB / 2 },
  track: { flex: 1, justifyContent: 'center' },
  line: { position: 'absolute', left: 0, right: 0, height: 6, borderRadius: radius.round },
  grip: { position: 'absolute', width: TOUCH, height: TOUCH, alignItems: 'center', justifyContent: 'center', cursor: 'pointer', touchAction: 'pan-y', userSelect: 'none' } as object,
  thumb: { width: THUMB, height: THUMB, borderRadius: radius.round, backgroundColor: colors.paper, borderWidth: stroke.rule, borderColor: colors.line, ...floating },
  picked: { backgroundColor: colors.brand },
});
