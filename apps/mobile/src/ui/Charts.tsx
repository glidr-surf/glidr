import { StyleSheet, View } from 'react-native';
import { WAVE_NAMES } from '../lib/words';
import { colors, radius, stroke } from '../theme';
import { Small, T } from './T';

const DOT = 22;

export interface Dot { value: number; color: string; row?: -1 | 0 | 1 }

function gathered(dots: Dot[]): (Dot & { count: number })[] {
  const places = new Map<string, Dot & { count: number }>();
  for (const dot of dots) {
    const place = `${dot.row}/${dot.value}`;
    places.set(place, { ...dot, count: (places.get(place)?.count ?? 0) + 1 });
  }
  return [...places.values()];
}

export function Scale({ name, low, high, dots }: { name: string; low: string; high: string; dots: Dot[] }) {
  return (
    <View style={{ marginBottom: 20 }}>
      <T weight="strong">{name}</T>
      <View style={styles.track} role="img" aria-label={`${name}: ${dots.map(({ value }) => value).join(', ')} out of 10`}>
        <View style={styles.line} />
        {gathered(dots).map(({ value, color, row = 0, count }) => (
          <View key={`${row}-${value}`} style={[styles.dot, { left: `${((value - 1) / 9) * 100}%`, top: 2 + row * 8, backgroundColor: color }]}>
            {count > 1 && <T size="tiny" weight="strong" color={colors.paper} style={styles.many}>{count}</T>}
          </View>
        ))}
      </View>
      <View style={styles.ends}><Small>{low}</Small><Small>{high}</Small></View>
    </View>
  );
}

export function Waves({ shares, tints }: { shares: number[][]; tints: string[] }) {
  const most = Math.max(0.01, ...shares.flat());
  return (
    <View style={styles.waves}>
      {WAVE_NAMES.map((name, wave) => {
        const ridden = shares.some((share) => share[wave] > 0);
        return (
          <View key={name} style={{ flex: 1, alignItems: 'center' }}>
            <View style={styles.bars}>
              {shares.map((share, side) => (
                <View key={side} style={{ flex: 1, alignItems: 'center' }}>
                  {share[wave] > 0 && <T size="tiny" weight="strong">{Math.round(share[wave] * 100)}%</T>}
                  <View style={[styles.bar, { height: share[wave] ? 20 + (52 * share[wave]) / most : 4, backgroundColor: share[wave] ? tints[side] : colors.line }]} />
                </View>
              ))}
            </View>
            <Small size="tiny" color={ridden ? colors.ink : colors.mid}>{name}</Small>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: { height: 26, marginHorizontal: DOT / 2, marginVertical: 4 },
  line: { position: 'absolute', left: -DOT / 2, right: -DOT / 2, top: 10, height: 6, borderRadius: radius.round, backgroundColor: colors.line },
  many: { textAlign: 'center' },
  dot: { position: 'absolute', justifyContent: 'center', borderWidth: stroke.on, borderColor: colors.paper, width: DOT, height: DOT, borderRadius: radius.round, marginLeft: -DOT / 2 },
  ends: { flexDirection: 'row', justifyContent: 'space-between' },
  waves: { flexDirection: 'row', alignItems: 'flex-end', gap: 4 },
  bar: { alignSelf: 'stretch', marginTop: 4, borderTopLeftRadius: 6, borderTopRightRadius: 6 },
  bars: { flexDirection: 'row', alignItems: 'flex-end', alignSelf: 'stretch', gap: 2, height: 96, marginBottom: 8 },
});
