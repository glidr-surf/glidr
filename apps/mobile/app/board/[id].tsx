import { useState } from 'react';
import { Linking, ScrollView, StyleSheet, View } from 'react-native';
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
import { boardTitle, plural, RIDE, sentence } from '../../src/lib/words';
import { useSheet } from '../../src/sheet/SheetContext';
import { colors, PAD, PAGE, posters, radius, stroke, textOn } from '../../src/theme';
import { Bookmark } from '../../src/ui/Bookmark';
import { Button, IconButton, TextButton } from '../../src/ui/Button';
import { Scale, Waves } from '../../src/ui/Charts';
import { Angles } from '../../src/ui/Angles';
import { FinRow, surfers } from '../../src/ui/Fins';
import { OpinionCard } from '../../src/ui/OpinionCard';
import { PENDING } from '../../src/ui/Community';
import { Card, Foot, Rest, Row, Section, Top, Trouble, UnderClock } from '../../src/ui/Page';
import { Pic } from '../../src/ui/Pic';
import { ProductCredit } from '../../src/ui/ProductCredit';
import { TapStars } from '../../src/ui/Stars';
import { Icon } from '../../src/ui/Icon';
import { Display, Heading, Small, T } from '../../src/ui/T';
import { Watch } from '../../src/ui/Watch';
import { useLayout } from '../../src/ui/useLayout';

const SIZES_SHOWN = 5;
const NO_BREAK = '\u00a0';
const POSTER = 480;

export default function BoardPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const { wide, clearBar } = useLayout();
  const [isPastPoster, setIsPastPoster] = useState(false);
  const loaded = useLoad(boardPage(id, user?.id));
  const [known] = useKnownBoards([id]);
  const board = loaded.status === 'ready' ? loaded.data?.board : known;
  useTitle(board && boardTitle(board));

  if (!board) return loaded.status === 'ready' ? <Trouble state={null} missing /> : <Trouble state={loaded} />;

  const page = loaded.status === 'ready' ? loaded.data : null;
  const facts = page
    ? <Facts {...page} />
    : loaded.status !== 'ready' && <Outline board={board} rest={loaded} />;
  if (wide) {
    return (
      <View style={styles.screen}>
        <View style={styles.top}><Top /></View>
        <View style={styles.split}>
          <Poster board={board} page={page} />
          <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.column}>{facts}<Foot /></ScrollView>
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
        <Poster board={board} page={page} />
        <View style={{ padding: PAD }}>{facts}<Foot /></View>
      </ScrollView>
      {isPastPoster && <UnderClock />}
    </View>
  );
}

function Poster({ board, page }: { board: Board; page: Page | null }) {
  const { open, say } = useSheet();
  const router = useRouter();
  const { wide, width, height, top } = useLayout();
  const { photo } = board;
  const ink = photo?.ink ?? 'red';
  const color = textOn(ink);
  const length = drawnLength(board);
  const tall = wide ? Math.min(height * 0.62, 520 + (length - 66) * 4) : Math.min(400, 300 + (length - 66) * 2.5);
  const room = wide ? Math.min(width, PAGE) / 2 - 260 : width - 184;
  const lengths = range(board, 0, feet);
  const litres = range(board, 3, String);
  const stock = (board.stockSizes?.length ?? 0) > 1 ? [lengths, litres && `${litres} L`] : [describe(board)];
  const isMine = page?.opinions.some((opinion) => opinion.isMine && opinion.owned === 'now');
  const tell = async () => { if ((await share(`/board/${board.id}`, board.name)) === 'copied') say('Link copied'); };

  return (
    <View style={[styles.poster, { backgroundColor: posters[ink], paddingTop: wide ? 88 : top + 72 }, wide ? styles.posterWide : { minHeight: POSTER + top }]}>
      <View style={styles.words}>
        <Link href={{ pathname: '/shaper/[id]', params: { id: board.shaperId } }} style={styles.maker}><T weight="strong" color={color}>{board.shaper}</T></Link>
        <Display size={wide ? 'xl' : 'l'} room={room} color={color} role="heading">{board.name}</Display>
        <T size="small" color={color} style={{ marginTop: 8 }}>{[sentence(board.type), ...stock].flatMap((part) => part ? part.replaceAll(' ', NO_BREAK) : []).join(' · ')}</T>
        {photo && !photo.by && <ProductCredit maker={board.shaper} name={board.name} source={board.sourceUrl} color={color} />}
        {photo?.by && (
          <View style={styles.credit}>
            <T size="tiny" weight="strong" color={color}>Photo by {photo.by.username}</T>
            <TextButton size="tiny" color={color} onPress={() => void Linking.openURL(`mailto:contact@glidr.surf?subject=${encodeURIComponent(`Photo of ${board.name}, ${board.id}`)}`)}>Report photo</TextButton>
          </View>
        )}
        {!photo && !board.pending && <TextButton color={color} onPress={() => open({ step: 'rate', boardId: board.id })}>Got one? Add a photo</TextButton>}
      </View>
      <View style={styles.stage}>
        <Pic board={board} photo={photo?.url} height={tall} lift="poster" />
        {board.length && (
          <View style={[styles.ruler, { height: tall, borderLeftColor: color }]}>
            <View style={[styles.tick, { top: 0, backgroundColor: color }]} />
            <T size="tiny" weight="strong" color={color}>{feet(board.length)}</T>
            <View style={[styles.tick, { bottom: 0, backgroundColor: color }]} />
          </View>
        )}
      </View>
      <View style={[styles.actions, { top: wide ? 24 : top + 12, left: wide ? 32 : PAD, right: wide ? 32 : PAD }]}>
        {!wide && <IconButton name="back" label="Back" fill={colors.paper} onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />}
        <View style={{ flex: 1 }} />
        {!isMine && <Bookmark boardId={board.id} isWished={page?.isWished ?? false} fill={colors.paper} />}
        {!board.pending && <IconButton name="share" label="Share this board" fill={colors.paper} onPress={tell} />}
      </View>
    </View>
  );
}

function Outline({ board, rest }: { board: Board; rest: Exclude<Loaded<unknown>, { status: 'ready' }> }) {
  const { user } = useAuth();
  return (
    <>
      <Verdict board={board} canRate={!user} />
      <Rest state={rest} />
    </>
  );
}

function Verdict({ board, again, mine, canRate = true }: { board: Board; again?: string; mine?: Page['opinions'][number]; canRate?: boolean }) {
  const { open } = useSheet();
  return (
    <View style={{ gap: 8 }}>
      <Card>
        {board.pending && <Small>{PENDING}</Small>}
        {board.opinionCount === 0 ? <Heading>No ratings yet</Heading> : (
          <View style={styles.score}>
            <Display size="l" testID="rating">{board.rating.toFixed(1)}</Display>
            <Icon name="starFull" size="m" />
            <View style={{ flex: 1, alignItems: 'flex-end' }}>
              <T weight="strong">{plural(board.opinionCount, 'opinion')}</T>
              {again && <Small>{again} would buy it again</Small>}
            </View>
          </View>
        )}
        {canRate && <View style={styles.ask}>
          {mine ? (
            <View style={styles.mine}>
              <T weight="strong" style={{ flex: 1 }}>You gave it {plural(mine.scores.overall_rating, 'star')}</T>
              <TextButton onPress={() => open({ step: 'rate', boardId: board.id })}>Edit</TextButton>
            </View>
          ) : (
            <>
              <T weight="strong">Ridden it? Tap a star.</T>
              <TapStars onRate={(rating) => open({ step: 'rate', boardId: board.id, rating })} />
            </>
          )}
        </View>}
      </Card>
      <Row testID="compare" onPress={() => open({ step: 'compare', board, side: 1 })}><T weight="strong" style={{ flex: 1 }}>Compare it with another</T></Row>
    </View>
  );
}

function Facts({ board, angles, facts, favouriteFins, opinions, videos }: Page) {
  const { user } = useAuth();
  const { open } = useSheet();
  const [allSizes, setAllSizes] = useState(false);
  const mine = opinions.find(({ isMine }) => isMine);
  const ink = board.photo?.ink ?? 'red';
  const tint = ink === 'yellow' ? colors.ink : colors[ink];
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
      <Verdict board={board} again={asked > 1 ? verdict : undefined} mine={mine} />
      <Angles board={board} angles={angles} />

      {opinions.length === 0 && <Watch videos={videos} />}

      {rides.length > 0 && (
        <Section title="How it rides">
          {rides.map(({ key, name, low, high }) => (
            <Scale key={key} name={name} low={low} high={high} dots={facts.rides[key]!.map((value) => ({ value, color: tint }))} />
          ))}
          <Small>Each dot is one surfer. A number means that many agree.</Small>
        </Section>
      )}

      {opinions.length > 0 && (
        <Section
          title="Opinions"
          end={user && !user.weight && <TextButton onPress={() => open({ step: 'size' })}>My size first</TextButton>}
        >
          <View style={{ gap: 12 }}>
            {opinions.map((opinion) => <OpinionCard key={opinion.id} opinion={opinion} board={board} />)}
          </View>
        </Section>
      )}

      {waves.some(Boolean) && <Section title="What they rode it in"><Waves shares={[waves]} tints={[tint]} /></Section>}

      {details.length > 0 && (
        <Section title="The details">
          {details.map(([label, value]) => (
            <View key={label} style={styles.detail}><T color={colors.mid} style={{ width: 120 }}>{label}</T><T weight="strong" style={{ flex: 1 }}>{value}</T></View>
          ))}
        </Section>
      )}

      <Section title="Favourite fins in it">
        {favouriteFins.map((fin) => <FinRow key={fin.id} fin={fin} end={surfers(fin.surfers)} />)}
        {favouriteFins.length === 0 && <T color={colors.mid}>None named yet.</T>}
        <TextButton leads testID="say-fins" onPress={() => open({ step: 'rate', boardId: board.id, detail: 'fins' })}>{mine?.fin ? 'Change yours' : 'Say yours'}</TextButton>
      </Section>

      {!!board.constructions?.length && (
        <Section title="Construction">
          <T>{board.constructions.join(' · ')}</T>
        </Section>
      )}

      {sizes.length > 0 && (
        <Section title="Stock sizes">
          {(allSizes ? sizes : sizes.slice(0, SIZES_SHOWN)).map(([long, wide, thick, volume], index) => (
            <View key={index} style={styles.size}>
              <T weight="strong" style={{ width: 80 }}>{feet(long)}</T>
              <T style={{ flex: 1 }}>{fraction(wide)} × {fraction(thick)}</T>
              {volume && <T color={colors.mid}>{volume} L</T>}
            </View>
          ))}
          {sizes.length > SIZES_SHOWN && !allSizes && <TextButton leads onPress={() => setAllSizes(true)}>All {sizes.length} sizes</TextButton>}
        </Section>
      )}

      {opinions.length > 0 && <Watch videos={videos} />}
    </>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.paper },
  top: { width: '100%', maxWidth: PAGE, alignSelf: 'center', paddingHorizontal: PAD },
  split: { flex: 1, flexDirection: 'row', width: '100%', maxWidth: PAGE, alignSelf: 'center', paddingHorizontal: PAD, gap: 32 },
  column: { paddingBottom: 64 },
  poster: { flexDirection: 'row', paddingHorizontal: PAD, paddingBottom: 32, overflow: 'hidden', borderBottomLeftRadius: radius.poster, borderBottomRightRadius: radius.poster },
  posterWide: { flex: 1.15, paddingHorizontal: 32, marginBottom: PAD, borderRadius: radius.poster },
  words: { flex: 1, justifyContent: 'flex-end', zIndex: 1 },
  maker: { paddingVertical: 8 },
  credit: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  stage: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  ruler: { justifyContent: 'center', paddingLeft: 12, borderLeftWidth: stroke.ink },
  tick: { position: 'absolute', left: -5, width: 9, height: stroke.ink },
  actions: { position: 'absolute', flexDirection: 'row', alignItems: 'center', gap: 8, zIndex: 2 },
  score: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  ask: { paddingTop: 16, marginTop: 16, borderTopWidth: stroke.rule, borderTopColor: colors.line },
  mine: { flexDirection: 'row', alignItems: 'center' },
  detail: { flexDirection: 'row', paddingVertical: 4 },
  size: { flexDirection: 'row', alignItems: 'center', minHeight: 48, borderBottomWidth: stroke.rule, borderBottomColor: colors.line },
});
