import type { ReactElement, ReactNode } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { Link } from 'expo-router';
import type { Board, Opinion } from '@glidr/data';
import { drawnLength } from '../lib/dims';
import { refreshEverything } from '../lib/catalogue';
import { colors, PAD, PAGE, stroke } from '../theme';
import { Icon } from './Icon';
import { UnderClock } from './Page';
import { Pic } from './Pic';
import { Stars } from './Stars';
import { Display, Small } from './T';
import { useLayout } from './useLayout';

const CELL = 150;

function Slot({ board, opinion, scale, width, testID = `board-${board.id}` }: {
  board: Board; opinion?: Opinion; scale: number; width: `${number}%`; testID?: string;
}) {
  return (
    <Link href={{ pathname: '/board/[id]', params: { id: board.id } }} asChild>
      <Pressable testID={testID} style={{ width }}>
        <View style={styles.stand}>
          <Pic board={board} photo={opinion?.photo?.url ?? board.photo?.url} height={Math.round(drawnLength(board) * scale)} />
        </View>
        <View style={styles.caption}>
          <Display size="s" numberOfLines={2} style={styles.centred}>{board.name}</Display>
          <Small numberOfLines={1} center>{board.shaper}</Small>
          {opinion ? <Stars rating={opinion.scores.overall_rating} size="xs" /> : board.opinionCount > 0 && (
            <View style={styles.rating}>
              <Icon name="starFull" size="xs" />
              <Small color={colors.ink} weight="bold">{board.rating.toFixed(1)}</Small>
              <Small>({board.opinionCount})</Small>
            </View>
          )}
        </View>
      </Pressable>
    </Link>
  );
}

export function Shelf({ boards }: { boards: Board[] }) {
  const { wide } = useLayout();
  const columns = wide ? 6 : 3;
  const rows = Array.from({ length: Math.ceil(boards.length / columns) }, (_, row) => boards.slice(row * columns, (row + 1) * columns));
  return rows.map((row) => (
    <View key={row[0].id} style={[styles.shelf, { flexDirection: 'row' }]}>
      {row.map((board) => <Slot key={board.id} board={board} scale={wide ? 2.75 : 1.95} width={`${100 / columns}%`} testID={`pick-${board.id}`} />)}
    </View>
  ));
}

export function Rack({ boards, mine, head, foot, empty, onMore }: {
  boards: Board[]; mine?: Map<string, Opinion>; head: ReactElement; foot?: ReactNode; empty?: ReactElement; onMore?: () => void;
}) {
  const { wide, width, clearBar } = useLayout();
  const columns = wide ? Math.floor((Math.min(width, PAGE) - 2 * PAD) / CELL) : 3;
  return (
    <View style={styles.page}>
      <FlatList
        key={columns}
        data={boards}
        keyExtractor={({ id }) => id}
        numColumns={columns}
        renderItem={({ item }) => <Slot board={item} opinion={mine?.get(item.id)} scale={wide ? 2.75 : 1.95} width={`${100 / columns}%`} />}
        ListHeaderComponent={head}
        ListFooterComponent={<>{foot}</>}
        ListEmptyComponent={empty}
        columnWrapperStyle={styles.shelf}
        contentContainerStyle={[styles.wrap, { paddingBottom: clearBar }]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        onEndReached={onMore}
        onEndReachedThreshold={0.6}
        refreshControl={<RefreshControl refreshing={false} onRefresh={refreshEverything} tintColor={colors.red} />}
      />
      <UnderClock />
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.paper },
  wrap: { width: '100%', maxWidth: PAGE, alignSelf: 'center', paddingHorizontal: PAD },
  shelf: { alignItems: 'flex-end', marginBottom: 28 },
  stand: { alignItems: 'center', justifyContent: 'flex-end', borderBottomWidth: stroke.ink, borderBottomColor: colors.ink, paddingHorizontal: 4 },
  caption: { alignItems: 'center', height: 96, paddingTop: 12, paddingHorizontal: 8 },
  centred: { textAlign: 'center' },
  rating: { flexDirection: 'row', alignItems: 'center', gap: 4 },
});
