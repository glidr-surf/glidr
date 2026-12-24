import { Pressable, StyleSheet, View } from 'react-native';
import { Link } from 'expo-router';
import type { HomePage } from '@glidr/data';
import { describeSize } from '../lib/surfer';
import { plural } from '../lib/words';
import { colors, PAD, PAGE, stroke, textOn } from '../theme';
import { TextButton } from './Button';
import { Pic } from './Pic';
import { Shelf } from './Rack';
import { Stars } from './Stars';
import { Display, Heading, Small, T } from './T';
import { useLayout } from './useLayout';

export function Highlight({ board, best }: NonNullable<HomePage['highlight']>) {
  const { wide } = useLayout();
  const ink = board.photo?.ink ?? 'red';
  const color = textOn(ink);
  const said = best
    ? [best.username, describeSize(best)].filter(Boolean).join(', ')
    : `By ${board.shaper}. ${board.opinionCount > 0 ? `${board.rating.toFixed(1)} out of 5 from ${plural(board.opinionCount, 'opinion')}.` : "Nobody's owned up to riding this yet."}`;
  return (
    <Link href={{ pathname: '/board/[id]', params: { id: board.id } }} asChild>
      <Pressable testID="highlight" style={{ ...styles.poster, ...(wide ? styles.posterWide : styles.posterPhone), backgroundColor: colors[ink] }}>
        <View style={styles.said}>
          {best && <T size={wide ? 'title' : 'large'} weight="medium" color={color} numberOfLines={8}>{best.text}</T>}
          <View style={{ marginTop: 'auto' }}>
            <Display size={best ? 'l' : 'xl'} color={color}>{board.name}</Display>
            <Small color={color} style={{ marginTop: 8 }}>{said}</Small>
          </View>
        </View>
        <Pic board={board} photo={board.photo?.url} height={wide ? 344 : 300} lift="poster" />
      </Pressable>
    </Link>
  );
}

export function HomeFeed({ home, onShuffle }: { home: HomePage; onShuffle: () => void }) {
  const { wide } = useLayout();
  return (
    <>
      {!wide && home.highlight && <Highlight {...home.highlight} />}
      {home.picks.length > 0 && (
        <>
          <View style={styles.head}>
            <Heading style={{ flex: 1 }}>Ridden any of these?</Heading>
            <TextButton testID="shuffle" size="small" onPress={onShuffle}>Show me others</TextButton>
          </View>
          <Shelf boards={home.picks} />
        </>
      )}
      {home.latest.length > 0 && (
        <>
          <View style={styles.head}><Heading>Latest from the lineup</Heading></View>
          <View style={wide && styles.columns}>
            {home.latest.map((latest) => <Latest key={latest.opinion.id} {...latest} />)}
          </View>
        </>
      )}
    </>
  );
}

function Latest({ board, opinion }: HomePage['latest'][number]) {
  const { wide } = useLayout();
  const toBoard = { pathname: '/board/[id]', params: { id: board.id } } as const;
  return (
    <View testID={`latest-${opinion.id}`} style={[styles.latest, wide && styles.half]}>
      <Link href={toBoard} asChild>
        <Pressable aria-label={board.name} style={styles.stand}><Pic board={board} photo={opinion.photo?.url ?? board.photo?.url} height={120} /></Pressable>
      </Link>
      <View style={{ flex: 1, gap: 4 }}>
        <View style={styles.name}>
          <Link href={opinion.isMine ? '/you' : { pathname: '/surfer/[id]', params: { id: opinion.userId } }}><T weight="bold">{opinion.username}</T></Link>
          <Small>{describeSize(opinion)}</Small>
        </View>
        <Link href={toBoard}><Display size="m">{board.name}</Display></Link>
        <Stars rating={opinion.scores.overall_rating} size="s" />
        {opinion.text && <T numberOfLines={5} style={{ marginTop: 4 }}>{opinion.text}</T>}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  poster: { flexDirection: 'row', gap: 16, alignItems: 'center' },
  posterWide: { flex: 1, maxWidth: 480, minHeight: 400, padding: 28 },
  posterPhone: { minHeight: 360, padding: 20, marginTop: 16 },
  said: { flex: 1, alignSelf: 'stretch', gap: 20 },
  head: { flexDirection: 'row', alignItems: 'center', minHeight: 44, marginTop: 28, marginBottom: 16 },
  columns: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 40 },
  latest: { flexDirection: 'row', gap: 16, paddingVertical: 20, borderTopWidth: stroke.rule, borderTopColor: colors.line },
  half: { flexBasis: '45%', flexGrow: 1, maxWidth: (PAGE - 2 * PAD - 40) / 2 },
  stand: { width: 56, alignItems: 'center' },
  name: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 8 },
});
