import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { colors, floating, radius, TOUCH } from '../theme';
import { Icon } from './Icon';
import { T } from './T';

export function Menu<Value extends string>({ options, picked, onPick, testID }: {
  options: readonly { value: Value; label: string }[]; picked: Value; onPick: (value: Value) => void; testID: string;
}) {
  const [isOpen, setOpen] = useState(false);
  return (
    <View style={{ zIndex: 2 }}>
      <Pressable testID={testID} role="button" aria-expanded={isOpen} onPress={() => setOpen(!isOpen)} style={styles.button}>
        <T size="small" weight="strong">{options.find(({ value }) => value === picked)?.label}</T>
        <Icon name="expand" size="xs" />
      </Pressable>
      {isOpen && <Pressable style={styles.away} onPress={() => setOpen(false)} aria-label="Close the menu" />}
      {isOpen && (
        <View style={styles.list} role="menu">
          {options.map(({ value, label }) => (
            <Pressable key={value} role="menuitem" onPress={() => { setOpen(false); onPick(value); }} style={styles.item}>
              <T size="small" weight={value === picked ? 'strong' : 'regular'}>{label}</T>
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  button: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: TOUCH },
  away: { position: 'fixed', top: 0, left: 0, right: 0, bottom: 0 } as object,
  list: { position: 'absolute', right: 0, top: TOUCH, width: 180, paddingVertical: 8, borderRadius: radius.card, backgroundColor: colors.raised, ...floating },
  item: { minHeight: TOUCH, paddingHorizontal: 20, justifyContent: 'center' },
});
