import { Pressable, StyleSheet, View } from 'react-native';
import { Link } from 'expo-router';
import type { HomePage } from '@glidr/data';
import { describeSize } from '../lib/surfer';
import { SafetyControls } from '../sheet/Safety';
import { colors, PAD, PAGE, radius } from '../theme';
import { TextButton } from './Button';
import { Carousel } from './Carousel';
import { Section } from './Page';
import { Pic } from './Pic';
import { Stars } from './Stars';
import { Rail } from './Tiles';
import { Small, T } from './T';
import { useLayout } from './useLayout';

export function HomeFeed({ home, onShuffle }: { home: HomePage; onShuffle: () => void }) {
  const { wide } = useLayout();
  return (
    <>
      {home.highlights.length > 0 && <Carousel key={home.highlights[0].board.id} highlights={home.highlights} />}
      {home.picks.length > 0 && (
        <Section title="Ridden any of these?" end={<TextButton testID="shuffle" onPress={onShuffle}>Show others</TextButton>}>
          <Rail boards={home.picks} />
        </Section>
      )}
      {home.latest.length > 0 && (
        <Section title="Latest from the lineup">
          <View style={wide ? styles.columns : { gap: 12 }}>
            {home.latest.map((latest) => <Latest key={latest.opinion.id} {...latest} />)}
          </View>
        </Section>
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
        <Pressable aria-label={board.name} style={styles.stand}><Pic board={board} photo={opinion.photo?.url ?? board.photo?.url} height={128} /></Pressable>
      </Link>
      <View style={{ flex: 1, gap: 4 }}>
        <Link href={toBoard}><T weight="strong">{board.name}</T></Link>
        <Stars rating={opinion.scores.overall_rating} size="xs" />
        {opinion.text && <T numberOfLines={5} style={{ marginTop: 8 }}>{opinion.text}</T>}
        <Link href={opinion.isMine ? '/you' : { pathname: '/surfer/[id]', params: { id: opinion.userId } }} style={{ marginTop: 8 }}>
          <Small>{[opinion.username, describeSize(opinion)].filter(Boolean).join(', ')}</Small>
        </Link>
        {!opinion.isMine && <SafetyControls target={{ kind: 'board', id: opinion.id, userId: opinion.userId, username: opinion.username }} />}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  columns: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  latest: { flexDirection: 'row', gap: 16, padding: 20, borderRadius: radius.card, backgroundColor: colors.well },
  half: { flexBasis: '45%', flexGrow: 1, maxWidth: (PAGE - 2 * PAD - 12) / 2 },
  stand: { width: 56, alignItems: 'center' },
});
