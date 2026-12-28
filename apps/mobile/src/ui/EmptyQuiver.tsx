import { StyleSheet, View } from 'react-native';
import type { BoardType } from '@glidr/data';
import { useSheet } from '../sheet/SheetContext';
import { colors, radius } from '../theme';
import { Button } from './Button';
import { Pic } from './Pic';
import { Heading, T } from './T';

const GHOSTS: { type: BoardType; height: number }[] = [
  { type: 'FISH', height: 104 },
  { type: 'MID', height: 132 },
  { type: 'LOG', height: 172 },
];

export function EmptyQuiver() {
  const { open } = useSheet();
  return (
    <View style={styles.box}>
      <View aria-hidden style={styles.ghosts}>
        {GHOSTS.map(({ type, height }) => <View key={type} style={{ opacity: 0.35 }}><Pic board={{ type }} height={height} /></View>)}
      </View>
      <Heading center>Your quiver is empty</Heading>
      <T center color={colors.mid} style={{ marginTop: 4, marginBottom: 20 }}>Every board you rate goes in here. Got it, sold it or just tried it.</T>
      <Button testID="rate-first" label="Rate your first board" onPress={() => open({ step: 'find' })} style={{ alignSelf: 'stretch' }} />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { width: '100%', maxWidth: 480, alignSelf: 'center', alignItems: 'center', padding: 24, borderRadius: radius.poster, backgroundColor: colors.well },
  ghosts: { flexDirection: 'row', alignItems: 'flex-end', gap: 32, paddingVertical: 24 },
});
