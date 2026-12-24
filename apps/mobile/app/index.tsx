import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Link } from 'expo-router';
import { getBoard, getBoards, getOpinions, getShapers, type Board, type BoardSort, type BoardType, type Opinion } from '@glidr/data';
import { useAuth } from '../src/context/AuthContext';
import { helpfulness } from '../src/lib/insights';
import { useLoad } from '../src/lib/load';
import { supabase } from '../src/lib/supabase';
import { describeSize } from '../src/lib/surfer';
import { useBoards } from '../src/lib/useBoards';
import { useTitle } from '../src/lib/useTitle';
import { BOARD_TYPES, plural, sentence } from '../src/lib/words';
import { SearchField } from '../src/sheet/Frame';
import { useSheet } from '../src/sheet/SheetContext';
import { colors, textOn, TOUCH } from '../src/theme';
import { Button, TextButton } from '../src/ui/Button';
import { Foot, Row, Top } from '../src/ui/Page';
import { Pic } from '../src/ui/Pic';
import { Rack } from '../src/ui/Rack';
import { Display, Heading, Small, T } from '../src/ui/T';
import { useLayout } from '../src/ui/useLayout';

const SORTS: { sort: BoardSort; label: string }[] = [
  { sort: 'talked', label: 'Most opinions' },
  { sort: 'rated', label: 'Best rated' },
  { sort: 'length', label: 'Shortest first' },
];
const VERSUS = /^(.+?)\s+(?:vs?\.?|or)\s+(.+)$/i;
const QUOTE = { from: 40, minWords: 6, maxLength: 260 };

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
      <View style={isGuest && (wide ? styles.hero : styles.heroPhone)}>
        <View style={isGuest && wide && styles.pitch}>
          {isGuest && (
            <View>
              <Display size={wide ? 116 : 58} role="heading">{wide ? "It's the\nboard,\nsilly." : "It's the board,\nsilly."}</Display>
              <T size={wide ? 20 : 17} style={styles.lead}>What boards actually ride like, from the people riding them.</T>
            </View>
          )}
          <SearchField testID="search" value={search} onChangeText={setSearch} />
        </View>
        {isGuest && wide && <Quote />}
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.types} keyboardShouldPersistTaps="handled">
        <Tab label="All" on={!type} onPress={() => setType(undefined)} />
        {BOARD_TYPES.map((one) => <Tab key={one} label={sentence(one)} on={type === one} onPress={() => setType(one)} />)}
        <View style={styles.divider} />
        <Link href="/shapers" style={styles.tab}><T weight="medium" color={colors.mid}>Shapers</T></Link>
      </ScrollView>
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
    <View style={{ paddingVertical: 32 }}>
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
      <View style={{ flexDirection: 'row', gap: 6, paddingVertical: 12 }}>
        {[left, right].map((board) => <Pic key={board.id} board={board} photo={board.photo?.url} height={60} />)}
      </View>
      <T weight="bold" style={{ flex: 1 }}>Compare {left.name} and {right.name}</T>
    </Row>
  );
}

function Quote() {
  const best = useLoad(async () => {
    const opinions = await getOpinions(supabase, { limit: QUOTE.from });
    const quotable = opinions.filter(({ text = '' }) => text.length <= QUOTE.maxLength && text.split(/\s+/).length >= QUOTE.minWords);
    const [opinion] = quotable.sort((a, b) => helpfulness(b) - helpfulness(a) || b.scores.overall_rating - a.scores.overall_rating) as (Opinion | undefined)[];
    const board = opinion && await getBoard(supabase, opinion.boardId);
    return board ? { opinion, board } : null;
  }, []);
  if (best.status !== 'ready' || !best.data) return null;

  const { opinion, board } = best.data;
  const ink = board.photo?.ink ?? 'red';
  const color = textOn(ink);
  const size = describeSize({ height: opinion.userHeight, weight: opinion.userWeight });
  return (
    <Link href={{ pathname: '/board/[id]', params: { id: board.id } }} asChild>
      <Pressable style={{ ...styles.quote, backgroundColor: colors[ink] }}>
        <View style={styles.said}>
          <T size={24} weight="medium" color={color}>{opinion.text}</T>
          <View><Display size={34} color={color}>{board.name}</Display><Small color={color}>{[opinion.username, size].filter(Boolean).join(', ')}</Small></View>
        </View>
        <Pic board={board} photo={board.photo?.url} height={344} lift="poster" />
      </Pressable>
    </Link>
  );
}

const styles = StyleSheet.create({
  hero: { flexDirection: 'row', gap: 48, paddingTop: 24, paddingBottom: 48 },
  heroPhone: { paddingTop: 8 },
  pitch: { flex: 1, justifyContent: 'space-between' },
  lead: { maxWidth: 420, marginTop: 14, marginBottom: 18 },
  quote: { flex: 1, maxWidth: 480, minHeight: 400, padding: 28, flexDirection: 'row', gap: 20, alignItems: 'center' },
  said: { flex: 1, alignSelf: 'stretch', justifyContent: 'space-between', gap: 18 },
  types: { gap: 22, paddingTop: 10, alignItems: 'center' },
  tab: { minHeight: TOUCH, paddingTop: 9, borderBottomWidth: 2, borderBottomColor: 'transparent' },
  tabOn: { borderBottomColor: colors.ink },
  divider: { width: 1, height: 24, backgroundColor: colors.line },
  sorts: { flexDirection: 'row', gap: 20 },
  sort: { minHeight: TOUCH, justifyContent: 'center' },
  loading: { height: 280, borderRadius: 12, backgroundColor: colors.well, opacity: 0.6 },
});
