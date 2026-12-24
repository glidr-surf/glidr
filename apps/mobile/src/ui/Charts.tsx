import { StyleSheet, View } from 'react-native';
import { WAVE_NAMES } from '../lib/words';
import { colors, radius, stroke } from '../theme';
import { Small, T } from './T';

const DOT = 16;

export interface Dot { value: number; color: string; row?: -1 | 0 | 1 }

export function Scale({ name, low, high, dots }: { name: string; low: string; high: string; dots: Dot[] }) {
  return (
    <View style={{ marginBottom: 20 }}>
      <T>{name}</T>
      <View style={styles.track} role="img" aria-label={`${name}: ${dots.map(({ value }) => value).join(', ')} out of 10`}>
        <View style={styles.line} />
        {dots.map(({ value, color, row = 0 }, index) => (
          <View key={index} style={[styles.dot, { left: `${((value - 1) / 9) * 100}%`, top: 5 + row * 8, backgroundColor: color, opacity: row ? 1 : 0.75 }]} />
        ))}
      </View>
      <View style={styles.ends}><Small>{low}</Small><Small>{high}</Small></View>
    </View>
  );
}

export function Waves({ shares, tints }: { shares: number[][]; tints: string[] }) {
  return (
    <View style={styles.waves}>
      {WAVE_NAMES.map((name, wave) => {
        const ridden = shares.some((share) => share[wave] > 0);
        return (
          <View key={name} style={{ flex: 1, alignItems: 'center' }}>
            <View style={styles.bars}>
              {shares.map((share, side) => (
                <View key={side} style={{ flex: 1, height: share[wave] ? 12 + 48 * share[wave] : 3, backgroundColor: share[wave] ? tints[side] : colors.line }} />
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
  line: { position: 'absolute', left: -DOT / 2, right: -DOT / 2, top: 12, height: stroke.ink, backgroundColor: colors.ink },
  dot: { position: 'absolute', width: DOT, height: DOT, borderRadius: radius.round, marginLeft: -DOT / 2 },
  ends: { flexDirection: 'row', justifyContent: 'space-between' },
  waves: { flexDirection: 'row', alignItems: 'flex-end', gap: 4 },
  bars: { flexDirection: 'row', alignItems: 'flex-end', alignSelf: 'stretch', gap: 2, height: 60, marginBottom: 8 },
});
