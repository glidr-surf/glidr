import { useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Link, useLocalSearchParams } from 'expo-router';
import type { Board, Comparison, Ink } from '@glidr/data';
import { useAuth } from '../../src/context/AuthContext';
import { drawnLength, feet, fraction, range } from '../../src/lib/dims';
import { verdict, waveShares } from '../../src/lib/insights';
import { useKnownBoards } from '../../src/lib/catalogue';
import { useLoad } from '../../src/lib/load';
import { comparison } from '../../src/lib/pages';
import { share } from '../../src/lib/share';
import { describeSize } from '../../src/lib/surfer';
import { useTitle } from '../../src/lib/useTitle';
import { plural, RIDE } from '../../src/lib/words';
import { BoardRow } from '../../src/sheet/BoardRow';
import { useSheet } from '../../src/sheet/SheetContext';
import { colors, PAD, PAGE, posters, radius, stroke, textOn } from '../../src/theme';
import { IconButton, TextButton } from '../../src/ui/Button';
import { Scale, Waves } from '../../src/ui/Charts';
import { OpinionCard } from '../../src/ui/OpinionCard';
import { Foot, Rest, Section, Top, Trouble, UnderClock } from '../../src/ui/Page';
import { Pic } from '../../src/ui/Pic';
import { Stars, TapStars } from '../../src/ui/Stars';
import { Display, Small, T } from '../../src/ui/T';
import { useLayout } from '../../src/ui/useLayout';

const SIDES = [0, 1] as const;

const SILENT: Comparison['sides'][0]['facts'] = { buyAgain: { yes: 0, asked: 0 }, rides: {}, waves: {}, lengths: [], fins: [], roles: [], conditions: [] };

const outlineOf = (left: Board, right: Board): Comparison => ({
  sides: [{ board: left, facts: SILENT, wins: [] }, { board: right, facts: SILENT, wins: [] }],
  isCallable: false, averages: { speed: null, manoeuvrability: null, paddle_power: null }, riddenBoth: [],
});

export default function ComparePage() {
  const { pair } = useLocalSearchParams<{ pair: string }>();
  const { user } = useAuth();
  const { open, say } = useSheet();
  const { wide, width, height, top, clearBar } = useLayout();
  const [isPast, setIsPast] = useState(false);
  const loaded = useLoad(comparison(pair, user?.id));
  const [left, right] = useKnownBoards(pair.split('-vs-'));
  const page = loaded.status === 'ready' ? loaded.data : left && right && left !== right ? outlineOf(left, right) : undefined;
  const title = page?.sides.map(({ board }) => board.name).join(' vs ');
  useTitle(title);

  if (page === undefined && loaded.status !== 'ready') return <Trouble state={loaded} />;
  if (!page) return <Trouble state={null} missing />;

  const { sides, averages, riddenBoth, sameLitres } = page;
  const boards = sides.map(({ board }) => board);
  const inks: [Ink, Ink] = boards[0].photo?.ink === 'blue' && boards[1].photo?.ink !== 'blue' ? ['blue', 'red'] : ['red', 'blue'];
  const tints = inks.map((ink) => colors[ink]);
  const half = Math.min(width, PAGE) / 2 - (wide ? 80 : 48);
  const tall = wide ? Math.min(height * 0.42, 400) : 240;
  const scale = tall / Math.max(...boards.map(drawnLength));
  const again = sides.map(({ facts }) => facts.buyAgain);
  const waves = sides.map(({ facts }) => waveShares(facts));
  const rides = RIDE.filter(({ key }) => averages[key]?.some((score) => score !== null));
  const sizes = [
    { label: 'Length', values: boards.map((board) => range(board, 0, feet)) },
    { label: 'Litres', values: boards.map((board) => range(board, 3, String)) },
    ...(sameLitres ? [{
      label: `Around ${sameLitres.litres} litres`,
      values: sameLitres.sizes.map(([length, width]) => `${feet(length)} × ${fraction(width)}`),
    }] : []),
  ].filter(({ values }) => values.some(Boolean));
  const quotes = sides.map(({ best }) => best);
  const tell = async () => { if ((await share(`/compare/${pair}`, title!)) === 'copied') say('Link copied'); };

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={{ paddingBottom: clearBar }} scrollEventThrottle={32} onScroll={({ nativeEvent }) => setIsPast(nativeEvent.contentOffset.y > tall + 120)}>
        <View style={styles.top}><Top end={<IconButton name="share" label="Share this comparison" fill={colors.well} onPress={tell} />} /></View>
        <View style={styles.top}><View style={styles.faces}>
          {boards.map((board, side) => (
            <View key={board.id} style={[styles.face, { backgroundColor: posters[inks[side]], alignItems: 'flex-start' }]}>
              <View style={[styles.floor, { height: tall + 28 }]}>
                <Pic board={board} photo={board.photo?.url} height={Math.round(drawnLength(board) * scale)} lift="poster" />
              </View>
              <View style={[styles.name, wide && { paddingHorizontal: 32 }]}>
                <Link href={{ pathname: '/board/[id]', params: { id: board.id } }}>
                  <Display size={wide ? 'l' : 's'} room={half} color={textOn(inks[side])}>{board.name}</Display>
                </Link>
                <TextButton color={textOn(inks[side])} onPress={() => open({ step: 'compare', board: boards[1 - side], side: SIDES[side] })}>Change</TextButton>
              </View>
            </View>
          ))}
        </View></View>

        {loaded.status !== 'ready' ? <View style={styles.notes}><Rest state={loaded} /></View> : <View style={styles.notes}>
          <T size="page" weight="bold" role="heading" testID="verdict">{verdict(page)}</T>
          <Small style={{ marginTop: 8 }}>
            {boards.some(({ opinionCount }) => opinionCount)
              ? `Going by ${plural(boards[0].opinionCount, 'opinion')} on the ${boards[0].name} and ${boards[1].opinionCount} on the ${boards[1].name}.`
              : 'No ratings yet'}
          </Small>

          {riddenBoth.length > 0 && (
            <Section title="Ridden both">
              {riddenBoth.map(({ userId, username, ratings: [left, right], ...size }) => (
                <Versus key={userId} left={<Stars rating={left} size={wide ? 's' : 'xs'} />} right={<Stars rating={right} size={wide ? 's' : 'xs'} />}>
                  <Link href={userId === user?.id ? '/you' : { pathname: '/surfer/[id]', params: { id: userId } }}><T weight="strong">{username}</T></Link>
                  <Small>{describeSize(size)}</Small>
                </Versus>
              ))}
            </Section>
          )}

          {boards.some(({ opinionCount }) => opinionCount > 0) && (
            <Section title="Everyone">
              <Versus left={<Score board={boards[0]} />} right={<Score board={boards[1]} />}><T color={colors.mid}>Rating</T></Versus>
              {again.some(({ asked }) => asked > 0) && (
                <Versus left={<T>{again[0].asked ? `${again[0].yes} of ${again[0].asked}` : '–'}</T>} right={<T>{again[1].asked ? `${again[1].yes} of ${again[1].asked}` : '–'}</T>}>
                  <T color={colors.mid} center>Would buy it again</T>
                </Versus>
              )}
            </Section>
          )}

          {rides.length > 0 && (
            <Section title="How they ride">
              {rides.map(({ key, name, low, high }) => (
                <Scale
                  key={key} name={name} low={low} high={high}
                  dots={SIDES.flatMap((side) => {
                    const value = averages[key]?.[side];
                    return typeof value === 'number' ? { value, color: tints[side], row: side === 0 ? -1 as const : 1 as const } : [];
                  })}
                />
              ))}
            </Section>
          )}

          {waves.flat().some(Boolean) && <Section title="What they rode them in"><Waves shares={waves} tints={tints} /></Section>}

          <Section title="Stock sizes">
            {sizes.map(({ label, values }) => (
              <Versus key={label} left={<T>{values[0] || '–'}</T>} right={<T style={{ textAlign: 'right' }}>{values[1] || '–'}</T>}><T color={colors.mid} center>{label}</T></Versus>
            ))}
            {sizes.length === 0 && <T color={colors.mid}>No sizes listed.</T>}
          </Section>

          {quotes.some(Boolean) && (
            <Section title="In their words">
              <View style={wide && { flexDirection: 'row', gap: 12 }}>
                {quotes.map((quote, side) => quote && (
                  <View key={quote.id} style={wide && { flex: 1 }}><OpinionCard opinion={quote} board={boards[side]} showBoard /></View>
                ))}
              </View>
            </Section>
          )}

          <Section title="Ridden either? Tap a star.">
            {boards.map((board, side) => {
              const { myRating } = sides[side];
              return (
                <BoardRow
                  key={board.id}
                  board={board}
                  end={myRating
                    ? <TextButton onPress={() => open({ step: 'rate', boardId: board.id })}>You gave it {myRating}</TextButton>
                    : <TapStars testID={`rate-${side}`} size="m" box={34} onRate={(rating) => open({ step: 'rate', boardId: board.id, rating })} />}
                />
              );
            })}
          </Section>
          <Foot />
        </View>}
      </ScrollView>
      <UnderClock />
      {isPast && (
        <View style={[styles.pinned, { paddingTop: top }]} aria-hidden>
          <View style={styles.names}>
            {boards.map((board, side) => (
              <View key={board.id} style={[styles.side, side === 1 && { flexDirection: 'row-reverse' }]}>
                <View style={[styles.mark, { backgroundColor: tints[side] }]} />
                <T size="small" weight="strong" numberOfLines={1} style={{ flexShrink: 1 }}>{board.name}</T>
              </View>
            ))}
          </View>
        </View>
      )}
    </View>
  );
}

function Versus({ left, right, children }: { left: ReactNode; right: ReactNode; children: ReactNode }) {
  return (
    <View style={styles.versus}>
      <View style={{ flex: 1, alignItems: 'flex-start' }}>{left}</View>
      <View style={{ flex: 1.2, alignItems: 'center' }}>{children}</View>
      <View style={{ flex: 1, alignItems: 'flex-end' }}>{right}</View>
    </View>
  );
}

function Score({ board }: { board: Board }) {
  return <Display size="s">{board.opinionCount ? board.rating.toFixed(1) : '–'}</Display>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.paper },
  top: { width: '100%', maxWidth: PAGE, alignSelf: 'center', paddingHorizontal: PAD },
  faces: { flexDirection: 'row', borderRadius: radius.poster, overflow: 'hidden' },
  face: { flex: 1, paddingBottom: 12 },
  floor: { alignSelf: 'stretch', alignItems: 'center', justifyContent: 'flex-end', marginBottom: 20 },
  name: { flex: 1, justifyContent: 'space-between', paddingLeft: 16, paddingRight: 12 },
  notes: { width: '100%', maxWidth: 760, alignSelf: 'center', paddingHorizontal: PAD, paddingTop: 24 },
  pinned: { position: 'absolute', top: 0, left: 0, right: 0, backgroundColor: colors.paper, borderBottomWidth: stroke.rule, borderBottomColor: colors.line },
  names: { flexDirection: 'row', width: '100%', maxWidth: 760, alignSelf: 'center', height: 56, alignItems: 'center', gap: 16, paddingHorizontal: PAD },
  side: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 },
  mark: { width: 12, height: 12, borderRadius: radius.round },
  versus: { flexDirection: 'row', alignItems: 'center', minHeight: 48, paddingVertical: 8, borderBottomWidth: stroke.rule, borderBottomColor: colors.line },
});
