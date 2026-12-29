import { useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { Link } from 'expo-router';
import type { HomePage } from '@glidr/data';
import { describeSize } from '../lib/surfer';
import { plural, quoted } from '../lib/words';
import { colors, PAD, PAGE, posters, radius, textOn } from '../theme';
import { IconButton } from './Button';
import { Pic } from './Pic';
import { Display, Small, T } from './T';
import { useLayout } from './useLayout';

const GAP = 12;
const PEEK = 20;
const COPIES = [0, 1, 2];
const SETTLED_MS = 140;

type Highlight = HomePage['highlights'][number];

export function Carousel({ highlights }: { highlights: Highlight[] }) {
  const { wide, width } = useLayout();
  const inside = Math.min(width, PAGE) - 2 * PAD;
  const card = wide ? Math.floor((inside - 2 * GAP) / 3) : width - 2 * PAD - PEEK;
  const step = card + GAP;
  const round = step * highlights.length;
  const list = useRef<ScrollView>(null);
  const settling = useRef<ReturnType<typeof setTimeout>>(undefined);
  const x = useRef(round);
  const [shown, setShown] = useState(0);

  const land = () => {
    const middle = round + (((x.current % round) + round) % round);
    if (Math.abs(middle - x.current) > 1) list.current?.scrollTo({ x: middle, animated: false });
  };
  const follow = ({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>) => {
    x.current = nativeEvent.contentOffset.x;
    setShown(Math.round(x.current / step) % highlights.length);
    clearTimeout(settling.current);
    settling.current = setTimeout(land, SETTLED_MS);
  };
  const turn = (by: 1 | -1) => list.current?.scrollTo({ x: (Math.round(x.current / step) + by) * step, animated: true });

  return (
    <View>
      <ScrollView
        ref={list}
        testID="highlights"
        horizontal
        showsHorizontalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={follow}
        onLayout={() => list.current?.scrollTo({ x: round, animated: false })}
        contentOffset={{ x: round, y: 0 }}
        style={[styles.list, wide && styles.listWide]}
        contentContainerStyle={[styles.inside, wide && { paddingHorizontal: 0 }]}
      >
        {COPIES.flatMap((copy) => highlights.map((highlight, index) => (
          <Slide key={`${copy}-${highlight.board.id}`} {...highlight} width={card} isTwin={copy !== 1} isFirst={copy === 1 && index === 0} />
        )))}
      </ScrollView>
      <View style={[styles.foot, wide && styles.footWide]}>
        <View style={styles.dots} role="img" aria-label={`${shown + 1} of ${highlights.length}`}>
          {highlights.map(({ board }, index) => <View key={board.id} style={[styles.dot, index === shown && styles.dotOn]} />)}
        </View>
        {wide && (
          <View style={styles.arrows}>
            <IconButton name="back" size="s" label="Previous board" fill={colors.well} onPress={() => turn(-1)} />
            <IconButton testID="next-highlight" name="forward" size="s" label="Next board" fill={colors.well} onPress={() => turn(1)} />
          </View>
        )}
      </View>
    </View>
  );
}

function Slide({ board, best, width, isTwin, isFirst }: Highlight & { width: number; isTwin: boolean; isFirst: boolean }) {
  const ink = board.photo?.ink ?? 'red';
  const color = textOn(ink);
  const said = best ? [best.username, describeSize(best)].filter(Boolean).join(', ')
    : board.opinionCount > 0 ? `${board.rating.toFixed(1)} out of 5 from ${plural(board.opinionCount, 'opinion')}` : 'No ratings yet';
  return (
    <Link href={{ pathname: '/board/[id]', params: { id: board.id } }} asChild>
      <Pressable testID={isFirst ? 'highlight' : undefined} aria-hidden={isTwin} tabIndex={isTwin ? -1 : 0} style={{ ...styles.slide, width, backgroundColor: posters[ink] }}>
        <View style={styles.words}>
          <T size="small" weight="strong" color={color} numberOfLines={1}>{board.shaper}</T>
          <View style={{ marginTop: 'auto', gap: 8 }}>
            {best && <T size="body" weight="strong" color={color} numberOfLines={7}>{quoted(best.text!)}</T>}
            <Display size={best ? 's' : 'm'} room={width * 0.56} color={color} numberOfLines={3}>{board.name}</Display>
            <Small color={color}>{said}</Small>
          </View>
        </View>
        <Pic board={board} photo={board.photo?.url} height={332} lift="poster" />
      </Pressable>
    </Link>
  );
}

const styles = StyleSheet.create({
  list: { flexGrow: 0, marginHorizontal: -PAD, scrollSnapType: 'x mandatory', scrollPaddingLeft: PAD } as object,
  listWide: { marginHorizontal: 0, scrollPaddingLeft: 0, borderRadius: radius.poster } as object,
  inside: { gap: GAP, paddingHorizontal: PAD },
  slide: { flexDirection: 'row', alignItems: 'center', gap: 12, height: 392, padding: 24, borderRadius: radius.poster, overflow: 'hidden', scrollSnapAlign: 'start' } as object,
  words: { flex: 1, alignSelf: 'stretch' },
  foot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', minHeight: 32 },
  footWide: { justifyContent: 'space-between', minHeight: 64 },
  dots: { flexDirection: 'row', gap: 4 },
  dot: { width: 6, height: 6, borderRadius: radius.round, backgroundColor: colors.line },
  dotOn: { width: 16, backgroundColor: colors.brand },
  arrows: { flexDirection: 'row', gap: 8 },
});
