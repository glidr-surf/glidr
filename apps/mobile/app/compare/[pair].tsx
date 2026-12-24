import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Link, useLocalSearchParams } from 'expo-router';
import { getBoards, getOpinions, type Board, type Ink } from '@glidr/data';
import { useAuth } from '../../src/context/AuthContext';
import { drawnLength, feet, range } from '../../src/lib/dims';
import { average, buyAgain, helpfulness, riddenBoth, sameLitres, scoresOf, verdict, wavesRidden } from '../../src/lib/insights';
import { useLoad } from '../../src/lib/load';
import { share } from '../../src/lib/share';
import { supabase } from '../../src/lib/supabase';
import { describeSize } from '../../src/lib/surfer';
import { useTitle } from '../../src/lib/useTitle';
import { plural, RIDE } from '../../src/lib/words';
import { BoardRow } from '../../src/sheet/BoardRow';
import { useSheet } from '../../src/sheet/SheetContext';
import { colors, PAD } from '../../src/theme';
import { IconButton, TextButton } from '../../src/ui/Button';
import { Scale, Waves } from '../../src/ui/Charts';
import { OpinionCard } from '../../src/ui/OpinionCard';
import { Foot, Section, Top, Trouble, UnderClock } from '../../src/ui/Page';
import { Pic } from '../../src/ui/Pic';
import { Stars, TapStars } from '../../src/ui/Stars';
import { Display, Small, T } from '../../src/ui/T';
import { useLayout } from '../../src/ui/useLayout';

const SIDES = [0, 1] as const;

export default function ComparePage() {
  const { pair } = useLocalSearchParams<{ pair: string }>();
  const { user } = useAuth();
  const { open, say } = useSheet();
  const { wide, width, height, clearBar } = useLayout();
  const loaded = useLoad(async () => {
    const ids = pair.split('-vs-');
    if (ids.length !== 2) return null;
    const [found, ...opinions] = await Promise.all([getBoards(supabase, { ids }), ...ids.map((boardId) => getOpinions(supabase, { boardId }))]);
    const boards = ids.flatMap((id) => found.find((board) => board.id === id) ?? []);
    return boards.length === 2 ? { boards, opinions } : null;
  }, [pair]);
  const title = loaded.status === 'ready' && loaded.data ? loaded.data.boards.map(({ name }) => name).join(' vs ') : undefined;
  useTitle(title);

  if (loaded.status !== 'ready') return <Trouble state={loaded} />;
  if (!loaded.data) return <Trouble state={null} missing />;

  const { boards, opinions } = loaded.data;
  const inks: [Ink, Ink] = boards[0].photo?.ink === 'blue' && boards[1].photo?.ink !== 'blue' ? ['blue', 'red'] : ['red', 'blue'];
  const tints = inks.map((ink) => colors[ink]);
  const longest = Math.max(...boards.flatMap(({ name }) => name.split(' ').map((word) => word.length)));
  const half = wide ? Math.min(width, 1200) / 2 - 80 : width / 2 - 32;
  const nameSize = Math.min(wide ? 104 : 54, Math.floor(half / (longest * 0.42)));
  const tall = wide ? Math.min(height * 0.5, 500) : 300;
  const scale = tall / Math.max(...boards.map(drawnLength));
  const again = opinions.map(buyAgain);
  const waves = opinions.map(wavesRidden);
  const both = riddenBoth(opinions);
  const rides = RIDE.filter(({ key }) => opinions.some((list) => scoresOf(list, key).length > 0));
  const litres = sameLitres(boards);
  const sizes = [
    { label: 'Length', values: boards.map((board) => range(board, 0, feet)) },
    { label: 'Litres', values: boards.map((board) => range(board, 3, String)) },
    ...(litres ? [{ label: `Around ${litres.litres} litres`, values: litres.sizes }] : []),
  ].filter(({ values }) => values.some(Boolean));
  const quotes = opinions.map((list) => list.filter(({ text }) => text).sort((a, b) => helpfulness(b) - helpfulness(a))[0]);
  const tell = async () => { if ((await share(`/compare/${pair}`, title!)) === 'copied') say('Link copied'); };

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={{ paddingBottom: clearBar }}>
        <View style={styles.top}><Top end={<IconButton name="share" label="Share this comparison" onPress={tell} />} /></View>
        <View style={{ flexDirection: 'row' }}>
          {boards.map((board, side) => (
            <View key={board.id} style={[styles.face, { backgroundColor: tints[side], alignItems: side === 0 && wide ? 'flex-end' : 'flex-start' }]}>
              <View style={[styles.floor, { height: tall + 28 }]}>
                <Pic board={board} photo={board.photo?.url} height={Math.round(drawnLength(board) * scale)} lift="poster" />
              </View>
              <View style={[styles.name, wide && { width: Math.min(width, 1200) / 2, paddingHorizontal: 40 }]}>
                <Link href={{ pathname: '/board/[id]', params: { id: board.id } }}>
                  <Display size={nameSize} color={colors.white}>{board.name.split(' ').join('\n')}</Display>
                </Link>
                <TextButton size={14} color={colors.white} onPress={() => open({ step: 'compare', board: boards[1 - side], side: SIDES[side] })}>Change</TextButton>
              </View>
            </View>
          ))}
        </View>

        <View style={styles.notes}>
          <Display size={wide ? 52 : 38} role="heading" testID="verdict">{verdict(boards, opinions)}</Display>
          <Small style={{ marginTop: 8, marginBottom: 28 }}>
            {opinions.some((list) => list.length)
              ? `Going by ${plural(opinions[0].length, 'opinion')} on the left and ${opinions[1].length} on the right.`
              : 'Nobody has rated either of them yet.'}
          </Small>

          {both.length > 0 && (
            <Section title="Ridden both">
              {both.map(([left, right]) => (
                <Versus
                  key={left.id}
                  left={<Stars rating={left.scores.overall_rating} size={wide ? 20 : 15} />}
                  right={<Stars rating={right.scores.overall_rating} size={wide ? 20 : 15} />}
                >
                  <Link href={left.userId === user?.id ? '/you' : { pathname: '/surfer/[id]', params: { id: left.userId } }}><T weight="bold">{left.username}</T></Link>
                  <Small>{describeSize({ height: left.userHeight, weight: left.userWeight })}</Small>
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
                    const scores = scoresOf(opinions[side], key);
                    return scores.length ? { value: average(scores), color: tints[side], row: side === 0 ? -1 as const : 1 as const } : [];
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
            {sizes.length === 0 && <T color={colors.mid}>Nobody has measured these yet.</T>}
          </Section>

          {quotes.some(Boolean) && (
            <Section title="In their words">
              <View style={wide && { flexDirection: 'row', gap: 40 }}>
                {quotes.map((quote, side) => quote && (
                  <View key={quote.id} style={wide && { flex: 1 }}><OpinionCard opinion={quote} board={boards[side]} showBoard /></View>
                ))}
              </View>
            </Section>
          )}

          <Section title="Ridden either? Tap a star.">
            {boards.map((board, side) => {
              const mine = opinions[side].find(({ userId }) => userId === user?.id);
              return (
                <BoardRow
                  key={board.id}
                  board={board}
                  end={mine
                    ? <TextButton onPress={() => open({ step: 'rate', boardId: board.id })}>You gave it {mine.scores.overall_rating}</TextButton>
                    : <TapStars testID={`rate-${side}`} size={22} box={34} onRate={(rating) => open({ step: 'rate', boardId: board.id, rating })} />}
                />
              );
            })}
          </Section>
          <Foot />
        </View>
      </ScrollView>
      <UnderClock />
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
  return <Display size={72}>{board.opinionCount ? board.rating.toFixed(1) : '–'}</Display>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.paper },
  top: { width: '100%', maxWidth: 1200, alignSelf: 'center', paddingHorizontal: PAD },
  face: { flex: 1, paddingBottom: 12 },
  floor: { alignSelf: 'stretch', alignItems: 'center', justifyContent: 'flex-end', borderBottomWidth: 1.5, borderBottomColor: colors.white, marginBottom: 16 },
  name: { paddingLeft: PAD, paddingRight: 12 },
  notes: { width: '100%', maxWidth: 760, alignSelf: 'center', paddingHorizontal: PAD, paddingTop: 28 },
  versus: { flexDirection: 'row', alignItems: 'center', minHeight: 48, paddingVertical: 6, borderTopWidth: 1, borderTopColor: colors.line },
});
