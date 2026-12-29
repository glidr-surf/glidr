import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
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
import { colors, radius, TALL, TOUCH } from '../src/theme';
import { Button, IconButton, TextButton } from '../src/ui/Button';
import { FinRow } from '../src/ui/Fins';
import { HomeFeed } from '../src/ui/HomeFeed';
import { Foot, Row, Top } from '../src/ui/Page';
import { Pic } from '../src/ui/Pic';
import { Menu } from '../src/ui/Menu';
import { PickRow } from '../src/ui/Picks';
import { Tiles } from '../src/ui/Tiles';
import { Heading, Headline, Small, T } from '../src/ui/T';
import { useLayout } from '../src/ui/useLayout';

const SORTS: { value: BoardSort; label: string }[] = [
  { value: 'talked', label: 'Most opinions' },
  { value: 'rated', label: 'Best rated' },
  { value: 'controversial', label: 'Controversial' },
];
const KINDS = [{ value: undefined, label: 'All' }, ...BOARD_TYPES.map((value) => ({ value, label: sentence(value) }))];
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
  const fins = showsFins && (found.isExact || boards.length === 0) ? found.fins : [];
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
      <View style={[styles.hero, wide && styles.heroWide]}>
        {(isGuest || wide) && (
          <View style={{ flex: wide ? 1 : undefined, gap: 4 }}>
            <Headline>{isGuest ? "It's the board, silly." : 'Surfed lately?'}</Headline>
            <T color={colors.mid}>{isGuest ? 'What boards actually ride like, from the people riding them.' : 'Say what the board was really like.'}</T>
          </View>
        )}
        <View style={[styles.search, wide && { width: 440 }]}>
          <SearchField
            testID="search"
            value={search}
            onChangeText={(text) => { if (!typed) setNarrowing(EVERYTHING); setSearch(text); }}
          />
          <IconButton
            testID="filter" name="filter" label={size ? `Filter, ${size}` : 'Filter'} color={size ? colors.paper : colors.ink} fill={size ? colors.brand : colors.well} style={styles.filter}
            onPress={() => open({ step: 'filter', search: typed, narrowing, onChange: setNarrowing })}
          />
        </View>
      </View>
      <PickRow testID="type" options={KINDS} picked={type} onPick={(one) => setNarrowing({ type: one, sizes })} />
      <View style={{ height: 16 }} />
      {showsFeed && (home.status === 'ready' ? <HomeFeed home={home.data} onShuffle={home.shuffle} /> : <View style={styles.loading} aria-busy aria-label="Loading" />)}
      {size !== '' && (
        <View style={styles.size}>
          <T weight="strong" style={{ flexShrink: 1 }}>{size}</T>
          <TextButton testID="any-size" color={colors.mid} onPress={() => setNarrowing({ type, sizes: {} })}>Any size</TextButton>
        </View>
      )}
      {!versus && (
        <View style={[styles.listHead, showsFeed && { marginTop: 24 }]}>
          <Heading style={{ flex: 1 }}>{showsFeed ? 'Every board' : 'total' in rest && rest.total !== undefined ? plural(rest.total, 'board') : 'Boards'}</Heading>
          <Menu testID="sort" options={SORTS} picked={sort} onPick={setSort} />
        </View>
      )}

      <View style={{ height: 8 }} />
      {pair.status === 'ready' && pair.data && <Versus boards={pair.data} />}
      {makers.map(({ id, name, location, boardCount }) => (
        <Row key={id} href={{ pathname: '/shaper/[id]', params: { id } }}>
          <View style={{ flex: 1 }}><T weight="strong">{name}</T><Small>{['Shaper', location, plural(boardCount, 'board')].filter(Boolean).join(' · ')}</Small></View>
        </Row>
      ))}
      {fins.map((fin) => <FinRow key={fin.id} fin={fin} />)}
      <View style={{ height: 16 }} />
    </View>
  );

  const hasFins = fins.length > 0;
  const empty = hasFins && status === 'ready' ? <View /> : status === 'loading' ? <View style={styles.loading} aria-busy aria-label="Loading" /> : (
    <View style={{ paddingVertical: 24 }}>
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
    <Tiles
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

function Versus({ boards: [left, right] }: { boards: Board[] }) {
  return (
    <Row href={{ pathname: '/compare/[pair]', params: { pair: `${left.id}-vs-${right.id}` } }}>
      <View style={{ flexDirection: 'row', gap: 8, paddingVertical: 12 }}>
        {[left, right].map((board) => <Pic key={board.id} board={board} photo={board.photo?.url} height={60} />)}
      </View>
      <T weight="strong" style={{ flex: 1 }}>Compare {left.name} and {right.name}</T>
    </Row>
  );
}

const styles = StyleSheet.create({
  hero: { gap: 20, paddingTop: 8, paddingBottom: 12 },
  heroWide: { flexDirection: 'row', alignItems: 'flex-end', paddingTop: 32, paddingBottom: 24, gap: 48 },
  listHead: { flexDirection: 'row', alignItems: 'center', minHeight: TOUCH, zIndex: 1 },
  search: { flexDirection: 'row', gap: 8 },
  filter: { width: TALL, height: TALL },
  size: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  loading: { height: 392, borderRadius: radius.poster, backgroundColor: colors.well },
});
