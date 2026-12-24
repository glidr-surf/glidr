import { Pressable, StyleSheet, View } from 'react-native';
import { colors, TOUCH, radius, stroke } from '../theme';
import { sentence } from '../lib/words';
import { T } from './T';

export function Pick({ label, on, onPress, grow, testID }: { label: string; on: boolean; onPress: () => void; grow?: boolean; testID?: string }) {
  return (
    <Pressable testID={testID} role="button" aria-pressed={on} onPress={onPress} style={[styles.pick, on && styles.on, grow && styles.grow]}>
      <T size="body" weight="medium" color={on ? colors.paper : colors.ink}>{label}</T>
    </Pressable>
  );
}

export function Picks<Value extends string>({ options, picked, onPick, label = sentence }: {
  options: readonly Value[]; picked: readonly Value[]; onPick: (value: Value) => void; label?: (value: Value) => string;
}) {
  return (
    <View style={styles.row}>
      {options.map((option) => (
        <Pick key={option} testID={`pick-${option}`} label={label(option)} on={picked.includes(option)} onPress={() => onPick(option)} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  pick: { minHeight: TOUCH, paddingHorizontal: 16, borderRadius: radius.round, borderWidth: stroke.ink, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  on: { backgroundColor: colors.ink, borderColor: colors.ink },
  grow: { flex: 1, minHeight: 48 },
});
