import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import type { FinSetup } from '@glidr/data';
import { useFins } from '../src/lib/useFins';
import { useTitle } from '../src/lib/useTitle';
import { FINS, sentence } from '../src/lib/words';
import { SearchField } from '../src/sheet/Frame';
import { useSheet } from '../src/sheet/SheetContext';
import { colors, stroke, TOUCH } from '../src/theme';
import { TextButton } from '../src/ui/Button';
import { FinRow } from '../src/ui/Fins';
import { Page } from '../src/ui/Page';
import { Headline, T } from '../src/ui/T';
import { useLayout } from '../src/ui/useLayout';

const SETUPS = FINS.filter((setup) => setup !== 'FINLESS');
const PROMPT = 'Fins or maker';

export default function FinsPage() {
  useTitle('Fins');
  const { open } = useSheet();
  const { wide } = useLayout();
  const [search, setSearch] = useState('');
  const [setup, setSetup] = useState<FinSetup | undefined>();
  const typed = search.trim();
  const { fins, status, more, ...rest } = useFins({ search: typed, setup });
  const tab = (label: string, one?: FinSetup) => (
    <Pressable key={label} testID={`setup-${label}`} role="button" aria-pressed={setup === one} onPress={() => setSetup(one)} style={[styles.tab, setup === one && styles.on]}>
      <T weight="medium" color={setup === one ? colors.ink : colors.mid}>{label}</T>
    </Pressable>
  );

  return (
    <Page>
      <View style={styles.head}>
        <Headline>Fins</Headline>
        <T style={{ marginTop: 12 }}>Same board, different fins, different board. Rate the ones you've ridden.</T>
        <SearchField testID="search-fins" value={search} onChangeText={setSearch} placeholder={PROMPT} aria-label={PROMPT} />
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.setups} contentContainerStyle={{ gap: 20 }}>
        {tab('All')}
        {SETUPS.map((one) => tab(sentence(one), one))}
      </ScrollView>
      <View style={wide && styles.columns}>
        {fins.map((fin) => <View key={fin.id} style={wide && styles.column}><FinRow fin={fin} /></View>)}
      </View>
      {status === 'failed' && <T style={{ paddingVertical: 20 }}>Couldn't load the fins. Try again in a sec.</T>}
      {status === 'ready' && fins.length === 0 && <T weight="bold" style={{ paddingTop: 20 }}>{typed ? `No “${typed}” yet.` : 'None of those yet.'}</T>}
      <View style={{ flexDirection: 'row', gap: 28 }}>
        {'hasMore' in rest && rest.hasMore && <TextButton testID="more-fins" onPress={more}>Show more</TextButton>}
        <TextButton testID="add-missing-fin" onPress={() => open({ step: 'find-fin' })}>Not here? Add them</TextButton>
      </View>
    </Page>
  );
}

const styles = StyleSheet.create({
  head: { paddingTop: 16, gap: 8 },
  setups: { flexGrow: 0, marginTop: 12, marginBottom: 12 },
  tab: { minHeight: TOUCH, paddingTop: 8, borderBottomWidth: stroke.on, borderBottomColor: 'transparent' },
  on: { borderBottomColor: colors.ink },
  columns: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 40 },
  column: { width: '30%' },
});
