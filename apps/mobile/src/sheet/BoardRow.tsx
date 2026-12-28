import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { Board } from '@glidr/data';
import { colors, radius, stroke } from '../theme';
import { Pic } from '../ui/Pic';
import { Small, T } from '../ui/T';

export function BoardRow({ board, onPress, end }: { board: Board; onPress?: () => void; end?: ReactNode }) {
  return (
    <Pressable testID={`pick-${board.id}`} role={onPress ? 'button' : undefined} disabled={!onPress} onPress={onPress} style={styles.row}>
      <View style={styles.pic}><Pic board={board} photo={board.photo?.url} height={52} /></View>
      <View style={{ flex: 1 }}>
        <T weight="strong">{board.name}</T>
        <Small>{board.shaper}{board.pending && ' · Pending review'}</Small>
      </View>
      {end}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: 88, borderBottomWidth: stroke.rule, borderBottomColor: colors.line },
  pic: { width: 64, height: 64, borderRadius: radius.well, backgroundColor: colors.well, alignItems: 'center', justifyContent: 'center' },
});
