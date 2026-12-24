import { useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Link } from 'expo-router';
import { getBoards, getHomePage, getShapers, type Board, type BoardSort, type BoardType } from '@glidr/data';
import { useAuth } from '../src/context/AuthContext';
import { refreshScreens, useLoad } from '../src/lib/load';
import { supabase } from '../src/lib/supabase';
import { useBoards } from '../src/lib/useBoards';
import { useTitle } from '../src/lib/useTitle';
import { BOARD_TYPES, plural, sentence } from '../src/lib/words';
import { SearchField } from '../src/sheet/Frame';
import { useSheet } from '../src/sheet/SheetContext';
import { colors, radius, stroke, TOUCH } from '../src/theme';
import { Button, TextButton } from '../src/ui/Button';
import { Highlight, HomeFeed } from '../src/ui/HomeFeed';
import { Foot, Row, Top } from '../src/ui/Page';
import { Pic } from '../src/ui/Pic';
import { Rack } from '../src/ui/Rack';
import { Heading, Headline, Small, T } from '../src/ui/T';
import { useLayout } from '../src/ui/useLayout';

const SORTS: { sort: BoardSort; label: string }[] = [
  { sort: 'talked', label: 'Most opinions' },
  { sort: 'rated', label: 'Best rated' },
  { sort: 'length', label: 'Shortest first' },
];
const VERSUS = /^(.+?)\s+(?:vs?\.?|or)\s+(.+)$/i;
const newSeed = () => String(Math.random());

export default function Home() {
  useTitle();
  const { auth } = useAuth();
  const { open } = useSheet();
  const { wide } = useLayout();
  const [search, setSearch] = useState('');
  const [type, setType] = useState<BoardType | undefined>();
  const [sort, setSort] = useState<BoardSort>('talked');
  const typed = search.trim();
  const versus = typed.match(VERSUS);
  const { boards, status, more, retry, ...rest } = useBoards({ search: versus ? versus[1] : typed, type, sort });
  const shapers = useLoad(() => getShapers(supabase), []);
  const isGuest = auth.status === 'guest';
  const seed = useRef(newSeed());
  const home = useLoad(() => getHomePage(supabase, seed.current), []);
  const shuffle = () => { seed.current = newSeed(); refreshScreens(); };
  const showsFeed = !typed && !type && home.status !== 'failed';
  const pair = useLoad(async () => {
    if (!versus) return null;
    const [[left], [right]] = await Promise.all([versus[1], versus[2]].map((name) => getBoards(supabase, { search: name, limit: 1 })));
    return left && right && left.id !== right.id ? [left, right] : null;
  }, [typed]);

  const makers = useMemo(() => {
    if (!typed || shapers.status !== 'ready') return [];
    return shapers.data.filter(({ name }) => name.toLowerCase().includes(typed.toLowerCase()));
  }, [typed, shapers]);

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
          <SearchField testID="search" value={search} onChangeText={(text) => { if (!typed) setType(undefined); setSearch(text); }} />
        </View>
        {wide && home.status === 'ready' && home.data.highlight && <Highlight {...home.data.highlight} />}
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.types} keyboardShouldPersistTaps="handled">
        <Tab label="All" on={!type} onPress={() => setType(undefined)} />
        {BOARD_TYPES.map((one) => <Tab key={one} label={sentence(one)} on={type === one} onPress={() => setType(one)} />)}
        <View style={styles.divider} />
        <Link href="/shapers" style={styles.tab}><T weight="medium" color={colors.mid}>Shapers</T></Link>
      </ScrollView>
      {showsFeed && (home.status === 'ready' ? <HomeFeed home={home.data} onShuffle={shuffle} /> : <View style={styles.loading} aria-busy aria-label="Loading" />)}
      {showsFeed && <Heading style={{ marginTop: 28 }}>Every board</Heading>}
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
      <View style={{ height: 28 }} />
    </View>
  );

  const empty = status === 'loading' ? <View style={styles.loading} aria-busy aria-label="Loading" /> : (
    <View style={{ paddingVertical: 28 }}>
      <Heading>{status === 'failed' ? "Couldn't load the boards." : typed ? `No “${typed}” yet.` : 'None of those yet.'}</Heading>
      {status !== 'failed' && <T color={colors.mid} style={{ marginBottom: 20 }}>Obscure shaper? Local legend? We want it all.</T>}
      {status === 'failed'
        ? <TextButton onPress={retry}>Try again</TextButton>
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
  sorts: { flexDirection: 'row', gap: 20 },
  sort: { minHeight: TOUCH, justifyContent: 'center' },
  loading: { height: 280, borderRadius: radius.well, backgroundColor: colors.well, opacity: 0.6 },
});
