import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Link } from 'expo-router';
import type { Board, BoardSort } from '@glidr/data';
import { useAuth } from '../src/context/AuthContext';
import { bestMatch } from '../src/lib/catalogue';
import { getReady, useLoad } from '../src/lib/load';
import { shapers as allShapers, surferPage } from '../src/lib/pages';
import { describeSizes } from '../src/lib/sizes';
import { useBoards } from '../src/lib/useBoards';
import { useFins } from '../src/lib/useFins';
import { useHome } from '../src/lib/useHome';
import { useTitle } from '../src/lib/useTitle';
import { BOARD_TYPES, plural, sentence } from '../src/lib/words';
import { SearchField } from '../src/sheet/Frame';
import { useSheet, type Narrowing } from '../src/sheet/SheetContext';
import { colors, radius, stroke, TOUCH } from '../src/theme';
import { Button, IconButton, TextButton } from '../src/ui/Button';
import { FinRow } from '../src/ui/Fins';
import { Highlight, HomeFeed } from '../src/ui/HomeFeed';
import { Foot, Row, Top } from '../src/ui/Page';
import { Pic } from '../src/ui/Pic';
import { Rack } from '../src/ui/Rack';
import { Heading, Headline, Small, T } from '../src/ui/T';
import { useLayout } from '../src/ui/useLayout';

const SORTS: { sort: BoardSort; label: string }[] = [
  { sort: 'talked', label: 'Most opinions' },
  { sort: 'rated', label: 'Best rated' },
  { sort: 'controversial', label: 'Controversial' },
];
const VERSUS = /^(.+?)\s+(?:vs?\.?|or)\s+(.+)$/i;
const EVERYTHING: Narrowing = { sizes: {} };
const ENOUGH_FOR_FINS = 2;
const FINS_SHOWN = 3;
const SETTLED_MS = 1500;

export default function Home() {
  useTitle();
  const { auth, user } = useAuth();
  const { open } = useSheet();
  const { wide } = useLayout();
  const [search, setSearch] = useState('');
  const [narrowing, setNarrowing] = useState<Narrowing>(EVERYTHING);
  const { type, sizes } = narrowing;
  const size = describeSizes(sizes);
  const [sort, setSort] = useState<BoardSort>('talked');
  const typed = search.trim();
  const versus = typed.match(VERSUS);
  const { boards, status, more, retry, ...rest } = useBoards({ search: versus ? versus[1] : typed, type, sizes, sort });
  const shapers = useLoad(allShapers);
  const isGuest = auth.status === 'guest';
  const home = useHome();
  const seen = home.status === 'ready' ? home.data.latest.map(({ opinion }) => opinion.userId).join() : '';
  useEffect(() => {
    if (!seen) return;
    const timer = setTimeout(() => { for (const id of new Set(seen.split(','))) getReady(surferPage(id, user?.id)); }, SETTLED_MS);
    return () => clearTimeout(timer);
  }, [seen, user?.id]);
  const showsFeed = !typed && !type && !size && home.status !== 'failed';
  const pair = useLoad({
    key: `pair/${versus ? typed : ''}`,
    load: async () => {
      if (!versus) return null;
      const [left, right] = await Promise.all([bestMatch(versus[1]), bestMatch(versus[2])]);
      return left && right && left.id !== right.id ? [left, right] : null;
    },
  });

  const showsFins = typed.length >= ENOUGH_FOR_FINS && !versus;
  const found = useFins({ search: showsFins ? typed : '', page: FINS_SHOWN });
  const fins = showsFins ? found.fins : [];
  const makers = useMemo(() => {
    if (!typed || shapers.status !== 'ready') return [];
    const named = shapers.data.filter(({ name }) => name.toLowerCase().includes(typed.toLowerCase()));
    const [found] = boards;
    if (named.length > 0 || !found || boards.some(({ shaperId }) => shaperId !== found.shaperId)) return named;
    return shapers.data.filter(({ id }) => id === found.shaperId);
  }, [typed, shapers, boards]);

  const head = (
    <View>
      <Top />
      <View style={wide ? styles.hero : isGuest && styles.heroPhone}>
        <View style={wide && styles.pitch}>
          {isGuest && (
            <View>
              <Headline>{wide ? "It's the\nboard,\nsilly." : "It's the board,\nsilly."}</Headline>
              <T size={wide ? 'large' : 'body'} style={styles.lead}>What boards actually ride like, from the people riding them.</T>
            </View>
          )}
          {!isGuest && wide && (
            <View>
              <Headline>{'Surfed\nlately?'}</Headline>
              <T size="large" style={styles.lead}>Say what the board was really like.</T>
            </View>
          )}
          <SearchField
            testID="search"
            value={search}
            onChangeText={(text) => { if (!typed) setNarrowing(EVERYTHING); setSearch(text); }}
            end={<IconButton testID="filter" name="filter" label={size ? `Filter, ${size}` : 'Filter'} color={size ? colors.red : undefined} edge="Right" onPress={() => open({ step: 'filter', search: typed, narrowing, onChange: setNarrowing })} />}
          />
        </View>
        {wide && home.status === 'ready' && home.data.highlight && <Highlight {...home.data.highlight} />}
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.types} keyboardShouldPersistTaps="handled">
        <Tab label="All" on={!type} onPress={() => setNarrowing({ sizes })} />
        {BOARD_TYPES.map((one) => <Tab key={one} label={sentence(one)} on={type === one} onPress={() => setNarrowing({ type: one, sizes })} />)}
        <View style={styles.divider} />
        <Link href="/shapers" style={styles.tab}><T weight="medium" color={colors.mid}>Shapers</T></Link>
        <Link href="/fins" style={styles.tab}><T weight="medium" color={colors.mid}>Fins</T></Link>
      </ScrollView>
      {showsFeed && (home.status === 'ready' ? <HomeFeed home={home.data} onShuffle={home.shuffle} /> : <View style={styles.loading} aria-busy aria-label="Loading" />)}
      {showsFeed && <Heading style={{ marginTop: 28 }}>Every board</Heading>}
      {size !== '' && (
        <View style={styles.size}>
          <T weight="medium" style={{ flexShrink: 1 }}>{size}</T>
          <TextButton testID="any-size" size="small" onPress={() => setNarrowing({ type, sizes: {} })}>Any size</TextButton>
        </View>
      )}
      <View style={styles.sorts}>
        {SORTS.map((one) => (
          <Pressable key={one.sort} role="button" aria-pressed={sort === one.sort} onPress={() => setSort(one.sort)} style={styles.sort}>
            <Small color={sort === one.sort ? colors.ink : colors.mid} underline={sort === one.sort}>{one.label}</Small>
          </Pressable>
        ))}
      </View>

      {pair.status === 'ready' && pair.data && <Versus boards={pair.data} />}
      {makers.map(({ id, name, location, boardCount }) => (
        <Row key={id} href={{ pathname: '/shaper/[id]', params: { id } }}>
          <View style={{ flex: 1 }}><T weight="bold">{name}</T><Small>{['Shaper', location].filter(Boolean).join(', ')}</Small></View>
          <T color={colors.mid}>{plural(boardCount, 'board')}</T>
        </Row>
      ))}
      {fins.map((fin) => <FinRow key={fin.id} fin={fin} />)}
      <View style={{ height: 28 }} />
    </View>
  );

  const hasFins = fins.length > 0;
  const empty = hasFins && status === 'ready' ? <View /> : status === 'loading' ? <View style={styles.loading} aria-busy aria-label="Loading" /> : (
    <View style={{ paddingVertical: 28 }}>
      <Heading>{status === 'failed' ? "Couldn't load the boards." : typed ? `No “${typed}” yet.` : size ? 'Nothing that size.' : 'None of those yet.'}</Heading>
      {status !== 'failed' && !size && <T color={colors.mid} style={{ marginBottom: 20 }}>Obscure shaper? Local legend? We want it all.</T>}
      {status === 'failed'
        ? <TextButton onPress={retry}>Try again</TextButton>
        : size ? <TextButton onPress={() => setNarrowing({ type, sizes: {} })}>Show any size</TextButton>
        : <Button style={{ alignSelf: 'flex-start' }} label="Add it and rate it" onPress={() => open({ step: 'add', name: typed })} />}
    </View>
  );
  const isEnd = boards.length > 0 && status === 'ready' && 'hasMore' in rest && !rest.hasMore;

  return (
    <Rack
      boards={versus ? [] : boards}
      head={head}
      empty={versus ? <View /> : empty}
      onMore={more}
      foot={(
        <>
          {isEnd && !versus && (
            <View style={{ alignItems: 'center' }}><TextButton testID="add-missing" onPress={() => open({ step: 'add', name: typed })}>Not here? Add it</TextButton></View>
          )}
          <Foot />
        </>
      )}
    />
  );
}

function Tab({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable testID={`type-${label}`} role="button" aria-pressed={on} onPress={onPress} style={[styles.tab, on && styles.tabOn]}>
      <T weight="medium" color={on ? colors.ink : colors.mid}>{label}</T>
    </Pressable>
  );
}

function Versus({ boards: [left, right] }: { boards: Board[] }) {
  return (
    <Row href={{ pathname: '/compare/[pair]', params: { pair: `${left.id}-vs-${right.id}` } }}>
      <View style={{ flexDirection: 'row', gap: 8, paddingVertical: 12 }}>
        {[left, right].map((board) => <Pic key={board.id} board={board} photo={board.photo?.url} height={60} />)}
      </View>
      <T weight="bold" style={{ flex: 1 }}>Compare {left.name} and {right.name}</T>
    </Row>
  );
}

const styles = StyleSheet.create({
  hero: { flexDirection: 'row', gap: 40, paddingTop: 28, paddingBottom: 40, minHeight: 472 },
  heroPhone: { paddingTop: 8 },
  pitch: { flex: 1, justifyContent: 'space-between' },
  lead: { maxWidth: 420, marginTop: 12, marginBottom: 20 },
  types: { gap: 20, paddingTop: 12, alignItems: 'center' },
  tab: { minHeight: TOUCH, paddingTop: 8, borderBottomWidth: stroke.on, borderBottomColor: 'transparent' },
  tabOn: { borderBottomColor: colors.ink },
  divider: { width: 1, height: 24, backgroundColor: colors.line },
  size: { flexDirection: 'row', alignItems: 'center', gap: 16, marginTop: 12 },
  sorts: { flexDirection: 'row', gap: 20 },
  sort: { minHeight: TOUCH, justifyContent: 'center' },
  loading: { height: 280, borderRadius: radius.well, backgroundColor: colors.well, opacity: 0.6 },
});
