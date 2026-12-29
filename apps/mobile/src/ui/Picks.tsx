import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { CHIP, colors, moves, PAD, radius, resting, TOUCH } from '../theme';
import { sentence } from '../lib/words';
import { T } from './T';

export function Pick({ label, on, onPress, grow, testID }: { label: string; on: boolean; onPress: () => void; grow?: boolean; testID?: string }) {
  return (
    <Pressable testID={testID} role="button" aria-pressed={on} onPress={onPress} style={[styles.touch, grow && { flex: 1 }]}>
      <View style={[styles.pick, on && styles.on, grow && styles.tall]}>
        <T size="small" weight="strong" color={on ? colors.paper : colors.ink} numberOfLines={1}>{label}</T>
      </View>
    </Pressable>
  );
}

export function Picks<Value extends string>({ options, picked, onPick, label = sentence }: {
  options: readonly Value[]; picked: readonly Value[]; onPick: (value: Value) => void; label?: (value: Value) => string;
}) {
  return (
    <View style={styles.wrap}>
      {options.map((option) => (
        <Pick key={option} testID={`pick-${option}`} label={label(option)} on={picked.includes(option)} onPress={() => onPick(option)} />
      ))}
    </View>
  );
}

export function PickRow<Value extends string>({ options, picked, onPick, testID }: {
  options: readonly { value: Value | undefined; label: string }[]; picked: Value | undefined; onPick: (value: Value | undefined) => void; testID: string;
}) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.row} contentContainerStyle={styles.rowInside} keyboardShouldPersistTaps="handled">
      {options.map(({ value, label }) => <Pick key={label} testID={`${testID}-${label}`} label={label} on={picked === value} onPress={() => onPick(value)} />)}
    </ScrollView>
  );
}

export function Switch<Value extends string>({ options, picked, onPick, testID }: {
  options: readonly { value: Value; label: string }[]; picked: Value; onPick: (value: Value) => void; testID: string;
}) {
  return (
    <View style={styles.track} role="tablist">
      {options.map(({ value, label }) => (
        <Pressable key={value} testID={`${testID}-${value}`} role="tab" aria-selected={picked === value} onPress={() => onPick(value)} style={[styles.side, picked === value && styles.thumb]}>
          <T size="small" weight="strong" color={picked === value ? colors.ink : colors.mid} numberOfLines={1}>{label}</T>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 8, marginTop: 8 },
  row: { flexGrow: 0, marginHorizontal: -PAD },
  rowInside: { gap: 8, paddingHorizontal: PAD },
  touch: { minHeight: TOUCH, justifyContent: 'center' },
  pick: { minHeight: CHIP, paddingHorizontal: 16, borderRadius: radius.round, backgroundColor: colors.well, alignItems: 'center', justifyContent: 'center', ...moves, transitionProperty: 'background-color' } as object,
  tall: { minHeight: TOUCH, paddingHorizontal: 8 },
  on: { backgroundColor: colors.brand },
  track: { flexDirection: 'row', height: TOUCH, padding: 4, borderRadius: radius.round, backgroundColor: colors.line },
  side: { flex: 1, paddingHorizontal: 12, borderRadius: radius.round, alignItems: 'center', justifyContent: 'center', ...moves, transitionProperty: 'background-color' } as object,
  thumb: { backgroundColor: colors.paper, ...resting },
});
