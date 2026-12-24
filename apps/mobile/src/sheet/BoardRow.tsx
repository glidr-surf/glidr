import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { Board } from '@glidr/data';
import { colors, stroke } from '../theme';
import { Pic } from '../ui/Pic';
import { Small, T } from '../ui/T';

export function BoardRow({ board, onPress, end }: { board: Board; onPress?: () => void; end?: ReactNode }) {
  return (
    <Pressable testID={`pick-${board.id}`} role={onPress ? 'button' : undefined} disabled={!onPress} onPress={onPress} style={styles.row}>
      <View style={styles.pic}><Pic board={board} photo={board.photo?.url} height={60} /></View>
      <View style={{ flex: 1 }}>
        <T weight="bold">{board.name}</T>
        <Small>{board.shaper}</Small>
      </View>
      {end}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: 76, borderTopWidth: stroke.rule, borderTopColor: colors.line },
  pic: { width: 28, alignItems: 'center' },
});
