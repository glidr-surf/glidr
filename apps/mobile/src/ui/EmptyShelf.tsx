import { View } from 'react-native';
import type { BoardType } from '@glidr/data';
import { useSheet } from '../sheet/SheetContext';
import { colors } from '../theme';
import { Button } from './Button';
import { Pic } from './Pic';

const GHOSTS: { type: BoardType; height: number }[] = [
  { type: 'FISH', height: 130 },
  { type: 'MID', height: 164 },
  { type: 'LOG', height: 218 },
];

export function EmptyShelf() {
  const { open } = useSheet();
  return (
    <View style={{ maxWidth: 420, gap: 28, paddingBottom: 32 }}>
      <View aria-hidden style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-around', borderBottomWidth: 1.5, borderBottomColor: colors.ink }}>
        {GHOSTS.map(({ type, height }) => <View key={type} style={{ opacity: 0.22 }}><Pic board={{ type }} height={height} /></View>)}
      </View>
      <Button testID="rate-first" label="Rate your first board" onPress={() => open({ step: 'find' })} />
    </View>
  );
}
