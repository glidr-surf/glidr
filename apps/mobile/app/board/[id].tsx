import { useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Link, useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { getBoard, getFollowing, getOpinions, getVotes, type Board, type Opinion } from '@glidr/data';
import { useAuth } from '../../src/context/AuthContext';
import { canCutOut } from '../../src/lib/cutout';
import { describe, drawnLength, feet, fraction, range } from '../../src/lib/dims';
import { average, buyAgain, common, forReader, scoresOf, wavesRidden } from '../../src/lib/insights';
import { useLoad } from '../../src/lib/load';
import { share } from '../../src/lib/share';
import { supabase } from '../../src/lib/supabase';
import { useTitle } from '../../src/lib/useTitle';
import { plural, RIDE, sentence } from '../../src/lib/words';
import { useSheet } from '../../src/sheet/SheetContext';
import { colors, PAD, textOn, TOUCH } from '../../src/theme';
import { Button, IconButton, TextButton } from '../../src/ui/Button';
import { Scale, Waves } from '../../src/ui/Charts';
import { OpinionCard, type Votes } from '../../src/ui/OpinionCard';
import { Foot, Section, Top, Trouble, UnderClock } from '../../src/ui/Page';
import { Pic } from '../../src/ui/Pic';
import { Stars, TapStars } from '../../src/ui/Stars';
import { Display, Heading, Small, T } from '../../src/ui/T';
import { useLayout } from '../../src/ui/useLayout';

const REPORT = 'mailto:dominik.harz@gmail.com?subject=';
const SIZES_SHOWN = 5;
const POSTER = 480;
const BEBAS_WIDTH = 0.42;

interface Loaded { board: Board; opinions: Opinion[]; votes: Votes; follows: string[] }

export default function BoardPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const { wide, clearBar } = useLayout();
  const [isPastPoster, setIsPastPoster] = useState(false);
  const loaded = useLoad<Loaded | null>(async () => {
    const [board, opinions, follows] = await Promise.all([
      getBoard(supabase, id),
      getOpinions(supabase, { boardId: id }),
      user ? getFollowing(supabase, user.id) : [],
    ]);
    if (!board) return null;
    return { board, opinions, follows, votes: user ? await getVotes(supabase, user.id, opinions.map((opinion) => opinion.id)) : {} };
  }, [id, user?.id]);
  useTitle(loaded.status === 'ready' ? loaded.data?.board.name : undefined);

  if (loaded.status !== 'ready') return <Trouble state={loaded} />;
  if (!loaded.data) return <Trouble state={null} missing />;

  const facts = <Facts {...loaded.data} />;
  if (wide) {
    return (
      <View style={styles.screen}>
        <View style={styles.top}><Top /></View>
        <View style={styles.split}>
          <Poster board={loaded.data.board} />
          <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.column}>{facts}</ScrollView>
        </View>
      </View>
    );
  }
  return (
    <View style={styles.screen}>
      <ScrollView
        contentContainerStyle={{ paddingBottom: clearBar }}
        scrollEventThrottle={32}
        onScroll={({ nativeEvent }) => setIsPastPoster(nativeEvent.contentOffset.y > POSTER)}
      >
        <Poster board={loaded.data.board} />
        <View style={{ padding: PAD, paddingTop: 28 }}>{facts}<Foot /></View>
      </ScrollView>
      {isPastPoster && <><StatusBar style="dark" /><UnderClock /></>}
    </View>
  );
}

function Poster({ board }: { board: Board }) {
  const { open, say } = useSheet();
  const router = useRouter();
  const { wide, width, height, top } = useLayout();
  const { photo } = board;
  const ink = photo?.ink ?? 'red';
  const color = textOn(ink);
  const words = board.name.split(' ');
  const longest = Math.max(...words.map((word) => word.length));
  const length = drawnLength(board);
  const tall = wide ? Math.min(height * 0.78, 520 + (length - 66) * 4) : Math.min(420, 300 + (length - 66) * 2.5);
  const room = wide ? width / 2 - 340 : width - 178;
  const size = Math.max(30, Math.min(wide ? 150 : 84, Math.floor(room / (longest * BEBAS_WIDTH))));
  const lengths = range(board, 0, feet);
  const litres = range(board, 3, String);
  const stock = (board.stockSizes?.length ?? 0) > 1
    ? [lengths, litres && `${litres} litres`]
    : [describe(board) && 'stock size', describe(board)];
  const tell = async () => { if ((await share(`/board/${board.id}`, board.name)) === 'copied') say('Link copied'); };

  return (
    <View style={[styles.poster, { backgroundColor: colors[ink], paddingTop: wide ? 32 : top + 64 }, wide ? styles.posterWide : { minHeight: POSTER + top }]}>
      <StatusBar style={ink === 'yellow' ? 'dark' : 'light'} />
      <View style={styles.words}>
        <Link href={{ pathname: '/shaper/[id]', params: { id: board.shaperId } }} style={styles.maker}><T size={14} weight="medium" underline color={color}>{board.shaper}</T></Link>
        <Display size={size} color={color} role="heading">{words.join('\n')}</Display>
        <T size={14} weight="medium" color={color} style={{ marginTop: 14 }}>
          {[sentence(board.type), stock[0]].filter(Boolean).join(', ')}{stock[1] ? `\n${stock[1]}` : ''}
        </T>
        {board.sourceUrl ? (
          <TextButton size={14} color={color} onPress={() => void Linking.openURL(board.sourceUrl!)}>{photo && !photo.by ? `Photo: ${board.shaper}` : `See it at ${board.shaper}`}</TextButton>
        ) : photo && !photo.by && <T size={14} color={color} style={{ marginTop: 12 }}>Photo: {board.shaper}</T>}
        {photo?.by && (
          <View style={styles.credit}>
            <T size={14} color={color}>Photo by {photo.by.username}</T>
            <TextButton size={14} color={color} onPress={() => void Linking.openURL(`${REPORT}${encodeURIComponent(`Photo of ${board.name}, ${board.id}`)}`)}>Report</TextButton>
          </View>
        )}
        {!photo && canCutOut && <TextButton size={14} color={color} onPress={() => open({ step: 'rate', boardId: board.id })}>Got one? Add a photo</TextButton>}
      </View>
      <View style={styles.stage}>
        <Pic board={board} photo={photo?.url} height={tall} lift="poster" />
        {board.length && (
          <View style={[styles.ruler, { height: tall, borderLeftColor: color }]}>
            <View style={[styles.tick, { top: 0, backgroundColor: color }]} />
            <T size={14} weight="medium" color={color}>{feet(board.length)}</T>
            <View style={[styles.tick, { bottom: 0, backgroundColor: color }]} />
          </View>
        )}
      </View>
      <View style={[styles.actions, { top: wide ? 16 : top + 8, left: wide ? 32 : PAD }]}>
        {!wide && router.canGoBack() && <IconButton name="back" label="Back" color={color} onPress={() => router.back()} style={{ marginLeft: -14 }} />}
        <Button testID="compare" small look="line" color={color} label="Compare" onPress={() => open({ step: 'compare', board, side: 1 })} />
        <IconButton name="share" label="Share this board" color={color} onPress={tell} />
      </View>
    </View>
  );
}

function Facts({ board, opinions, votes, follows }: Loaded) {
  const { user } = useAuth();
  const { open } = useSheet();
  const [allSizes, setAllSizes] = useState(false);
  const mine = opinions.find(({ userId }) => userId === user?.id);
  const again = buyAgain(opinions);
  const rides = RIDE.filter(({ key }) => scoresOf(opinions, key).length > 0);
  const waves = wavesRidden(opinions);
  const sizes = board.stockSizes ?? [];
  const lengths = [...new Set(opinions.flatMap(({ tags }) => tags.board_length ?? []))].sort();
  const details = [
    ['Ridden at', lengths.length > 1 ? `${lengths[0]} to ${lengths.at(-1)}` : lengths[0]],
    ['Fins', common(opinions, 'fin_setup', 2)],
    ['Mostly a', common(opinions, 'quiver_role', 2)],
    ['Conditions', common(opinions, 'wave_quality', 2)],
    ['They call it a', common(opinions, 'vibe_tag', 1)],
  ].filter(([, value]) => value);
  const verdict = again.yes === again.asked ? (again.yes === 2 ? 'Both' : `All ${again.yes}`) : again.yes === 0 ? 'None' : `${again.yes} of ${again.asked}`;

  return (
    <>
      {opinions.length > 0 ? (
        <View style={styles.score}>
          <Display size={96} testID="rating">{board.rating.toFixed(1)}</Display>
          <View>
            <Stars rating={board.rating} size={22} />
            <T>{opinions.length === 1 ? 'One opinion so far' : plural(opinions.length, 'opinion')}</T>
            {again.asked > 1 && <T>{verdict} would buy it again</T>}
          </View>
        </View>
      ) : (
        <View style={{ paddingBottom: 28 }}>
          <Heading size={22}>Nobody's owned up to riding this yet.</Heading>
          <T color={colors.mid}>First one in sets the tone.</T>
        </View>
      )}

      <Section>
        {mine ? (
          <View style={styles.mine}>
            <Heading style={{ flex: 1 }}>You gave it {plural(mine.scores.overall_rating, 'star')}</Heading>
            <Button small look="quiet" label="Edit" onPress={() => open({ step: 'rate', boardId: board.id })} />
          </View>
        ) : (
          <>
            <Heading>Ridden it? Tap a star.</Heading>
            <TapStars onRate={(rating) => open({ step: 'rate', boardId: board.id, rating })} />
          </>
        )}
      </Section>

      {rides.length > 0 && (
        <Section title="How it rides">
          {rides.map(({ key, name, low, high }) => (
            <Scale key={key} name={name} low={low} high={high} dots={scoresOf(opinions, key).map((value) => ({ value, color: colors.red }))} />
          ))}
          <Small>Each dot is one surfer.</Small>
        </Section>
      )}

      {waves.some(Boolean) && <Section title="What they rode it in"><Waves shares={[waves]} tints={[colors.blue]} /></Section>}

      {details.length > 0 && (
        <Section title="The details">
          {details.map(([label, value]) => (
            <View key={label} style={styles.detail}><T color={colors.mid} style={{ width: 130 }}>{label}</T><T style={{ flex: 1 }}>{value}</T></View>
          ))}
        </Section>
      )}

      {sizes.length > 0 && (
        <Section title="Stock sizes">
          {(allSizes ? sizes : sizes.slice(0, SIZES_SHOWN)).map(([long, wide, thick, volume], index) => (
            <View key={index} style={[styles.size, index === 0 && { borderTopWidth: 0 }]}>
              <T weight="bold" style={{ width: 82 }}>{feet(long)}</T>
              <T style={{ flex: 1 }}>{fraction(wide)} × {fraction(thick)}</T>
              {volume && <T color={colors.mid}>{volume} L</T>}
            </View>
          ))}
          {sizes.length > SIZES_SHOWN && !allSizes && <TextButton onPress={() => setAllSizes(true)}>All {sizes.length} sizes</TextButton>}
        </Section>
      )}

      {opinions.length > 0 && (
        <Section
          title="Opinions"
          end={user && !user.weight && <TextButton size={14} onPress={() => open({ step: 'size' })}>Put surfers my size first</TextButton>}
        >
          {forReader(opinions, user && { id: user.id, size: user, follows }).map((opinion) => (
            <OpinionCard key={opinion.id} opinion={opinion} board={board} vote={votes[opinion.id]} />
          ))}
        </Section>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.paper },
  top: { width: '100%', maxWidth: 1200, alignSelf: 'center', paddingHorizontal: PAD },
  split: { flex: 1, flexDirection: 'row' },
  column: { padding: 56, paddingTop: 40, paddingBottom: 120, maxWidth: 680, width: '100%' },
  poster: { flexDirection: 'row', paddingHorizontal: PAD, paddingBottom: 24, overflow: 'hidden' },
  posterWide: { flex: 1, paddingHorizontal: 32, paddingBottom: 32 },
  words: { flex: 1, justifyContent: 'flex-end', zIndex: 1 },
  maker: { minHeight: TOUCH, paddingTop: 16 },
  credit: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  stage: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  ruler: { justifyContent: 'center', paddingLeft: 10, borderLeftWidth: 1.5 },
  tick: { position: 'absolute', left: -5, width: 9, height: 1.5 },
  actions: { position: 'absolute', flexDirection: 'row', alignItems: 'center', gap: 4, zIndex: 2 },
  score: { flexDirection: 'row', alignItems: 'center', gap: 18, paddingBottom: 24 },
  mine: { flexDirection: 'row', alignItems: 'center' },
  detail: { flexDirection: 'row', paddingVertical: 3 },
  size: { flexDirection: 'row', alignItems: 'center', minHeight: 40, borderTopWidth: 1, borderTopColor: colors.line },
});
