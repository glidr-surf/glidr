import { useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Link, useLocalSearchParams, useRouter } from 'expo-router';
import type { Board, BoardPage as Page } from '@glidr/data';
import { useAuth } from '../../src/context/AuthContext';
import { describe, drawnLength, feet, fraction, range } from '../../src/lib/dims';
import { listed, waveShares } from '../../src/lib/insights';
import { useKnownBoards } from '../../src/lib/catalogue';
import { useLoad, type Loaded } from '../../src/lib/load';
import { boardPage } from '../../src/lib/pages';
import { share } from '../../src/lib/share';
import { useTitle } from '../../src/lib/useTitle';
import { plural, RIDE, sentence } from '../../src/lib/words';
import { useSheet } from '../../src/sheet/SheetContext';
import { colors, display, PAD, PAGE, stroke, textOn, TOUCH } from '../../src/theme';
import { Button, IconButton, TextButton } from '../../src/ui/Button';
import { Scale, Waves } from '../../src/ui/Charts';
import { Angles } from '../../src/ui/Angles';
import { FinRow, surfers } from '../../src/ui/Fins';
import { Icon } from '../../src/ui/Icon';
import { OpinionCard } from '../../src/ui/OpinionCard';
import { Foot, Rest, Section, Top, Trouble, UnderClock } from '../../src/ui/Page';
import { Pic } from '../../src/ui/Pic';
import { Stars, TapStars } from '../../src/ui/Stars';
import { Display, Heading, Small, T } from '../../src/ui/T';
import { Watch } from '../../src/ui/Watch';
import { useLayout } from '../../src/ui/useLayout';

const REPORT = 'mailto:dominik.harz@gmail.com?subject=';
const SIZES_SHOWN = 5;
const POSTER = 480;
const BEBAS_WIDTH = 0.42;

export default function BoardPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const { wide, clearBar } = useLayout();
  const [isPastPoster, setIsPastPoster] = useState(false);
  const loaded = useLoad(boardPage(id, user?.id));
  const [known] = useKnownBoards([id]);
  const board = loaded.status === 'ready' ? loaded.data?.board : known;
  useTitle(board?.name);

  if (!board) return loaded.status === 'ready' ? <Trouble state={null} missing /> : <Trouble state={loaded} />;

  const facts = loaded.status === 'ready' && loaded.data
    ? <><Angles {...loaded.data} /><Facts {...loaded.data} /></>
    : loaded.status !== 'ready' && <Outline board={board} rest={loaded} />;
  if (wide) {
    return (
      <View style={styles.screen}>
        <View style={styles.top}><Top /></View>
        <View style={styles.split}>
          <Poster board={board} />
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
        <Poster board={board} />
        <View style={{ padding: PAD, paddingTop: 28 }}>{facts}<Foot /></View>
      </ScrollView>
      {isPastPoster && <UnderClock />}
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
  const size = Math.max(30, Math.min(wide ? display.xxl : 84, Math.floor(room / (longest * BEBAS_WIDTH))));
  const lengths = range(board, 0, feet);
  const litres = range(board, 3, String);
  const stock = (board.stockSizes?.length ?? 0) > 1
    ? [lengths, litres && `${litres} litres`]
    : [describe(board) && 'stock size', describe(board)];
  const tell = async () => { if ((await share(`/board/${board.id}`, board.name)) === 'copied') say('Link copied'); };

  return (
    <View style={[styles.poster, { backgroundColor: colors[ink], paddingTop: wide ? 32 : top + 64 }, wide ? styles.posterWide : { minHeight: POSTER + top }]}>
      <View style={styles.words}>
        <Link href={{ pathname: '/shaper/[id]', params: { id: board.shaperId } }} style={styles.maker}><T size="small" weight="medium" underline color={color}>{board.shaper}</T></Link>
        <Display fit={size} color={color} role="heading">{words.join('\n')}</Display>
        <T size="small" weight="medium" color={color} style={{ marginTop: 12 }}>
          {[sentence(board.type), stock[0]].filter(Boolean).join(', ')}{stock[1] ? `\n${stock[1]}` : ''}
        </T>
        {board.sourceUrl ? (
          <TextButton size="small" color={color} onPress={() => void Linking.openURL(board.sourceUrl!)}>{photo && !photo.by ? `Photo: ${board.shaper}` : `See it at ${board.shaper}`}</TextButton>
        ) : photo && !photo.by && <T size="small" color={color} style={{ marginTop: 12 }}>Photo: {board.shaper}</T>}
        {photo?.by && (
          <View style={styles.credit}>
            <T size="small" color={color}>Photo by {photo.by.username}</T>
            <TextButton size="small" color={color} onPress={() => void Linking.openURL(`${REPORT}${encodeURIComponent(`Photo of ${board.name}, ${board.id}`)}`)}>Report</TextButton>
          </View>
        )}
        {!photo && <TextButton size="small" color={color} onPress={() => open({ step: 'rate', boardId: board.id })}>Got one? Add a photo</TextButton>}
      </View>
      <View style={styles.stage}>
        <Pic board={board} photo={photo?.url} height={tall} lift="poster" />
        {board.length && (
          <View style={[styles.ruler, { height: tall, borderLeftColor: color }]}>
            <View style={[styles.tick, { top: 0, backgroundColor: color }]} />
            <T size="small" weight="medium" color={color}>{feet(board.length)}</T>
            <View style={[styles.tick, { bottom: 0, backgroundColor: color }]} />
          </View>
        )}
      </View>
      <View style={[styles.actions, { top: wide ? 16 : top + 8, left: wide ? 32 : PAD, right: wide ? 32 : PAD }]}>
        {!wide && router.canGoBack() && <IconButton name="back" label="Back" color={color} onPress={() => router.back()} edge="Left" />}
        <IconButton name="share" label="Share this board" color={color} onPress={tell} edge="Right" style={{ marginLeft: 'auto' }} />
      </View>
    </View>
  );
}

function Outline({ board, rest }: { board: Board; rest: Exclude<Loaded<unknown>, { status: 'ready' }> }) {
  const { user } = useAuth();
  return (
    <>
      <Score board={board} />
      {!user && <Ridden board={board} />}
      <Rest state={rest} />
    </>
  );
}

function Score({ board, again }: { board: Board; again?: string }) {
  if (board.opinionCount === 0) {
    return (
      <View style={{ paddingBottom: 28 }}>
        <Heading size="title">Nobody's owned up to riding this yet.</Heading>
        <T color={colors.mid}>First one in sets the tone.</T>
      </View>
    );
  }
  return (
    <View style={styles.score}>
      <Display size="xxl" testID="rating">{board.rating.toFixed(1)}</Display>
      <View>
        <Stars rating={board.rating} size="m" />
        <T>{board.opinionCount === 1 ? 'One opinion so far' : plural(board.opinionCount, 'opinion')}</T>
        {again && <T>{again} would buy it again</T>}
      </View>
    </View>
  );
}

function Ridden({ board, mine }: { board: Board; mine?: Page['opinions'][number] }) {
  const { open } = useSheet();
  return (
    <>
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
      <Pressable testID="compare" role="button" onPress={() => open({ step: 'compare', board, side: 1 })} style={styles.compare}>
        <T style={{ flex: 1 }}>Torn between two? Compare it</T>
        <Icon name="forward" size="xs" color={colors.mid} />
      </Pressable>
    </>
  );
}

function Facts({ board, facts, favouriteFins, opinions, videos }: Page) {
  const { user } = useAuth();
  const { open } = useSheet();
  const [allSizes, setAllSizes] = useState(false);
  const mine = opinions.find(({ isMine }) => isMine);
  const { yes, asked } = facts.buyAgain;
  const rides = RIDE.filter(({ key }) => facts.rides[key]);
  const waves = waveShares(facts);
  const sizes = board.stockSizes ?? [];
  const details = [
    ['Ridden at', [...new Set([facts.lengths[0], facts.lengths.at(-1)])].join(' to ')],
    ['Fins', listed(facts.fins)],
    ['Mostly a', listed(facts.roles)],
    ['Conditions', listed(facts.conditions)],
  ].filter(([, value]) => value);
  const verdict = yes === asked ? (yes === 2 ? 'Both' : `All ${yes}`) : yes === 0 ? 'None' : `${yes} of ${asked}`;

  return (
    <>
      <Score board={board} again={asked > 1 ? verdict : undefined} />
      <Ridden board={board} mine={mine} />

      {opinions.length === 0 && <Watch videos={videos} />}

      {rides.length > 0 && (
        <Section title="How it rides">
          {rides.map(({ key, name, low, high }) => (
            <Scale key={key} name={name} low={low} high={high} dots={facts.rides[key]!.map((value) => ({ value, color: colors.red }))} />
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

      <Section title="Favourite fins in it">
        {favouriteFins.map((fin) => <FinRow key={fin.id} fin={fin} end={surfers(fin.surfers)} />)}
        {favouriteFins.length === 0 && <T color={colors.mid}>Nobody's said yet.</T>}
        <TextButton testID="say-fins" onPress={() => open({ step: 'rate', boardId: board.id, detail: 'fins' })}>{mine?.fin ? 'Change yours' : 'Say yours'}</TextButton>
      </Section>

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
          end={user && !user.weight && <TextButton size="small" onPress={() => open({ step: 'size' })}>Put surfers my size first</TextButton>}
        >
          {opinions.map((opinion) => (
            <OpinionCard key={opinion.id} opinion={opinion} board={board} />
          ))}
        </Section>
      )}

      {opinions.length > 0 && <Watch videos={videos} />}
    </>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.paper },
  top: { width: '100%', maxWidth: PAGE, alignSelf: 'center', paddingHorizontal: PAD },
  split: { flex: 1, flexDirection: 'row' },
  column: { padding: 56, paddingTop: 40, paddingBottom: 120, maxWidth: 680, width: '100%' },
  poster: { flexDirection: 'row', paddingHorizontal: PAD, paddingBottom: 28, overflow: 'hidden' },
  posterWide: { flex: 1, paddingHorizontal: 28, paddingBottom: 28 },
  words: { flex: 1, justifyContent: 'flex-end', zIndex: 1 },
  maker: { minHeight: TOUCH, paddingTop: 16 },
  credit: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  stage: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  ruler: { justifyContent: 'center', paddingLeft: 12, borderLeftWidth: stroke.ink },
  tick: { position: 'absolute', left: -5, width: 9, height: stroke.ink },
  actions: { position: 'absolute', flexDirection: 'row', alignItems: 'center', gap: 4, zIndex: 2 },
  compare: { flexDirection: 'row', alignItems: 'center', minHeight: 60, borderTopWidth: stroke.rule, borderTopColor: colors.line },
  score: { flexDirection: 'row', alignItems: 'center', gap: 20, paddingBottom: 28 },
  mine: { flexDirection: 'row', alignItems: 'center' },
  detail: { flexDirection: 'row', paddingVertical: 4 },
  size: { flexDirection: 'row', alignItems: 'center', minHeight: 40, borderTopWidth: stroke.rule, borderTopColor: colors.line },
});
