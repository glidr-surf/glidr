import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useLoad } from '../src/lib/load';
import { shapers as allShapers } from '../src/lib/pages';
import { useTitle } from '../src/lib/useTitle';
import { plural } from '../src/lib/words';
import { SearchField } from '../src/sheet/Frame';
import { colors, PAD, PAGE } from '../src/theme';
import { Page, Row, Trouble } from '../src/ui/Page';
import { Headline, Small, T } from '../src/ui/T';
import { useLayout } from '../src/ui/useLayout';

const PROMPT = 'Shaper';

export default function ShapersPage() {
  useTitle('Shapers');
  const { wide } = useLayout();
  const loaded = useLoad(allShapers);
  const [search, setSearch] = useState('');
  if (loaded.status !== 'ready') return <Trouble state={loaded} />;

  const typed = search.trim().toLowerCase();
  const shapers = loaded.data.filter(({ name }) => name.toLowerCase().includes(typed)).sort((a, b) => a.name.localeCompare(b.name));
  return (
    <Page>
      <View style={[styles.head, wide && styles.headWide]}>
        <View style={{ flex: wide ? 1 : undefined, gap: 4 }}>
          <Headline>Shapers</Headline>
          <T color={colors.mid}>{loaded.data.length} of them. Missing one? Add their board and they're in.</T>
        </View>
        <View style={[{ flexDirection: 'row' }, wide && { width: 440 }]}><SearchField testID="search-shapers" value={search} onChangeText={setSearch} placeholder={PROMPT} aria-label={PROMPT} /></View>
      </View>
      {shapers.length === 0 && <T weight="strong" style={{ paddingTop: 20 }}>No “{search.trim()}” yet.</T>}
      <View style={wide && styles.columns}>
        {shapers.map(({ id, name, boardCount }) => (
          <View key={id} style={wide && styles.column}>
            <Row href={{ pathname: '/shaper/[id]', params: { id } }}>
              <View style={{ flex: 1 }}><T weight="strong" numberOfLines={1}>{name}</T><Small>{plural(boardCount, 'board')}</Small></View>
            </Row>
          </View>
        ))}
      </View>
    </Page>
  );
}

const styles = StyleSheet.create({
  head: { gap: 20, paddingTop: 8, paddingBottom: 12 },
  headWide: { flexDirection: 'row', alignItems: 'flex-end', paddingTop: 32, paddingBottom: 24, gap: 48 },
  columns: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 32 },
  column: { width: (PAGE - 2 * PAD - 64) / 3, flexShrink: 1, minWidth: 220 },
});
