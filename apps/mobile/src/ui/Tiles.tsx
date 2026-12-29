import type { ReactElement, ReactNode } from 'react';
import { FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { Link } from 'expo-router';
import type { Board, Opinion } from '@glidr/data';
import { drawnLength } from '../lib/dims';
import { refreshEverything } from '../lib/catalogue';
import { colors, moves, PAD, PAGE, radius } from '../theme';
import { Icon } from './Icon';
import { UnderClock } from './Page';
import { Pic } from './Pic';
import { Stars } from './Stars';
import { Small, T } from './T';
import { useLayout } from './useLayout';

const FLOOR = 12;
const [SHORTEST, LONGEST] = [60, 114];
const [SMALLEST_SHARE, LARGEST_SHARE] = [0.82, 1];
const WELL_RATIO = { phone: 1.7, laptop: 1.4 };

const share = (board: Board): number => {
  const place = (Math.min(LONGEST, Math.max(SHORTEST, drawnLength(board))) - SHORTEST) / (LONGEST - SHORTEST);
  return SMALLEST_SHARE + place * (LARGEST_SHARE - SMALLEST_SHARE);
};

export function Rated({ rating, count }: { rating: number; count: number }) {
  if (count === 0) return <Small numberOfLines={1}>No ratings yet</Small>;
  return (
    <View style={styles.rated}>
      <Icon name="starFull" size="xs" />
      <Small weight="strong" color={colors.ink}>{rating.toFixed(1)}</Small>
      <Small>({count})</Small>
    </View>
  );
}

function Tile({ board, opinion, width, testID = `board-${board.id}` }: { board: Board; opinion?: Opinion; width: number; testID?: string }) {
  const { wide } = useLayout();
  const tall = Math.round(width * WELL_RATIO[wide ? 'laptop' : 'phone']);
  return (
    <Link href={{ pathname: '/board/[id]', params: { id: board.id } }} asChild>
      <Pressable testID={testID} style={{ width }}>
        {({ pressed }) => (
          <>
            <View style={[styles.well, { height: tall }, pressed && styles.pressed]}>
              <Pic board={board} photo={opinion?.photo?.url ?? board.photo?.url} height={Math.round((tall - 2 * FLOOR) * share(board))} />
            </View>
            <View style={styles.caption}>
              <T size="small" weight="strong" numberOfLines={1}>{board.name}</T>
              <Small numberOfLines={wide ? 1 : 2}>{board.shaper}</Small>
              {opinion?.tags.construction?.[0] && <Small numberOfLines={1}>{opinion.tags.construction[0]}</Small>}
              {board.pending && <Small>Pending review</Small>}
              {opinion ? <Stars rating={opinion.scores.overall_rating} size="xs" /> : <Rated rating={board.rating} count={board.opinionCount} />}
            </View>
          </>
        )}
      </Pressable>
    </Link>
  );
}

export function Rail({ boards }: { boards: Board[] }) {
  const { wide } = useLayout();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.rail} contentContainerStyle={styles.railInside}>
      {boards.map((board) => <Tile key={board.id} board={board} width={wide ? 176 : 124} testID={`pick-${board.id}`} />)}
    </ScrollView>
  );
}

export function Tiles({ boards, mine, head, foot, empty, onMore }: {
  boards: Board[]; mine?: Map<string, Opinion>; head: ReactElement; foot?: ReactNode; empty?: ReactElement; onMore?: () => void;
}) {
  const { wide, width, clearBar } = useLayout();
  const gap = wide ? 12 : 8;
  const inside = Math.min(width, PAGE) - 2 * PAD;
  const columns = wide ? Math.max(3, Math.floor(inside / 210)) : 3;
  const tile = Math.floor((inside - gap * (columns - 1)) / columns);
  return (
    <View style={styles.page}>
      <FlatList
        key={columns}
        data={boards}
        keyExtractor={({ id }) => id}
        numColumns={columns}
        renderItem={({ item }) => <Tile board={item} opinion={mine?.get(item.id)} width={tile} />}
        ListHeaderComponent={head}
        ListHeaderComponentStyle={{ zIndex: 1 }}
        ListFooterComponent={<>{foot}</>}
        ListEmptyComponent={empty}
        columnWrapperStyle={[styles.line, { gap }]}
        contentContainerStyle={[styles.wrap, { paddingBottom: clearBar }]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        onEndReached={onMore}
        onEndReachedThreshold={0.6}
        refreshControl={<RefreshControl refreshing={false} onRefresh={refreshEverything} tintColor={colors.mid} />}
      />
      <UnderClock />
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.paper },
  wrap: { width: '100%', maxWidth: PAGE, alignSelf: 'center', paddingHorizontal: PAD },
  line: { marginBottom: 24 },
  rail: { flexGrow: 0, marginHorizontal: -PAD },
  railInside: { gap: 8, paddingHorizontal: PAD },
  well: { borderRadius: radius.card, backgroundColor: colors.well, alignItems: 'center', justifyContent: 'flex-end', paddingBottom: FLOOR, ...moves, transitionProperty: 'transform' } as object,
  pressed: { transform: [{ scale: 0.97 }] },
  caption: { paddingTop: 12, paddingHorizontal: 4, gap: 2 },
  rated: { flexDirection: 'row', alignItems: 'center', gap: 4 },
});
