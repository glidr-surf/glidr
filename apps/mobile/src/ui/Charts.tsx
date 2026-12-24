import { StyleSheet, View } from 'react-native';
import { average } from '../lib/insights';
import { WAVE_NAMES } from '../lib/words';
import { colors } from '../theme';
import { Small, T } from './T';

export interface Dot { value: number; color: string; row?: -1 | 0 | 1 }

export function Scale({ name, low, high, dots }: { name: string; low: string; high: string; dots: Dot[] }) {
  return (
    <View style={{ marginBottom: 22 }}>
      <T>{name}</T>
      <View style={styles.track} role="img" aria-label={`${name}: ${average(dots.map(({ value }) => value)).toFixed(1)} out of 10`}>
        <View style={styles.line} />
        {dots.map(({ value, color, row = 0 }, index) => (
          <View key={index} style={[styles.dot, { left: `${((value - 1) / 9) * 100}%`, top: 6 + row * 8, backgroundColor: color, opacity: row ? 1 : 0.75 }]} />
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
            <Small size={13} color={ridden ? colors.ink : colors.mid}>{name}</Small>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: { height: 26, marginHorizontal: 7, marginVertical: 4 },
  line: { position: 'absolute', left: -7, right: -7, top: 12, height: 1.5, backgroundColor: colors.ink },
  dot: { position: 'absolute', width: 14, height: 14, borderRadius: 7, marginLeft: -7 },
  ends: { flexDirection: 'row', justifyContent: 'space-between' },
  waves: { flexDirection: 'row', alignItems: 'flex-end', gap: 4 },
  bars: { flexDirection: 'row', alignItems: 'flex-end', alignSelf: 'stretch', gap: 2, height: 60, marginBottom: 8 },
});
