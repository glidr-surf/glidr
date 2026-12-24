import type { ReactElement, ReactNode } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { Link } from 'expo-router';
import type { Board, Opinion } from '@glidr/data';
import { drawnLength } from '../lib/dims';
import { refreshScreens } from '../lib/load';
import { colors, PAD, PAGE } from '../theme';
import { Icon } from './Icon';
import { UnderClock } from './Page';
import { Pic } from './Pic';
import { Stars } from './Stars';
import { Display, Small } from './T';
import { useLayout } from './useLayout';

const CELL = 150;

function Slot({ board, opinion, scale, width }: { board: Board; opinion?: Opinion; scale: number; width: `${number}%` }) {
  return (
    <Link href={{ pathname: '/board/[id]', params: { id: board.id } }} asChild>
      <Pressable testID={`board-${board.id}`} style={{ width }}>
        <View style={styles.stand}>
          <Pic board={board} photo={opinion?.photo?.url ?? board.photo?.url} height={Math.round(drawnLength(board) * scale)} />
        </View>
        <View style={styles.caption}>
          <Display size={21} numberOfLines={2} style={styles.centred}>{board.name}</Display>
          <Small numberOfLines={1} center>{board.shaper}</Small>
          {opinion ? <Stars rating={opinion.scores.overall_rating} size={14} /> : board.opinionCount > 0 && (
            <View style={styles.rating}>
              <Icon name="starFull" size={13} />
              <Small color={colors.ink} weight="bold">{board.rating.toFixed(1)}</Small>
              <Small>({board.opinionCount})</Small>
            </View>
          )}
        </View>
      </Pressable>
    </Link>
  );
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
        refreshControl={<RefreshControl refreshing={false} onRefresh={refreshScreens} tintColor={colors.red} />}
      />
      <UnderClock />
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.paper },
  wrap: { width: '100%', maxWidth: PAGE, alignSelf: 'center', paddingHorizontal: PAD },
  shelf: { alignItems: 'flex-end', marginBottom: 32 },
  stand: { alignItems: 'center', justifyContent: 'flex-end', borderBottomWidth: 1.5, borderBottomColor: colors.ink, paddingHorizontal: 4 },
  caption: { alignItems: 'center', height: 96, paddingTop: 12, paddingHorizontal: 6 },
  centred: { textAlign: 'center' },
  rating: { flexDirection: 'row', alignItems: 'center', gap: 4 },
});
