import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { FinSetup } from '@glidr/data';
import { useFins } from '../src/lib/useFins';
import { useTitle } from '../src/lib/useTitle';
import { FINS, sentence } from '../src/lib/words';
import { SearchField } from '../src/sheet/Frame';
import { useSheet } from '../src/sheet/SheetContext';
import { colors, PAD, PAGE, radius } from '../src/theme';
import { TextButton } from '../src/ui/Button';
import { FinRow } from '../src/ui/Fins';
import { Page } from '../src/ui/Page';
import { PickRow } from '../src/ui/Picks';
import { Headline, T } from '../src/ui/T';
import { useLayout } from '../src/ui/useLayout';

const SETUPS = [{ value: undefined, label: 'All' }, ...FINS.filter((setup) => setup !== 'FINLESS').map((value) => ({ value, label: sentence(value) }))];
const PROMPT = 'Fins or maker';

export default function FinsPage() {
  useTitle('Fins');
  const { open } = useSheet();
  const { wide } = useLayout();
  const [search, setSearch] = useState('');
  const [setup, setSetup] = useState<FinSetup | undefined>();
  const typed = search.trim();
  const { fins, status, more, ...rest } = useFins({ search: typed, setup });
  return (
    <Page>
      <View style={[styles.head, wide && styles.headWide]}>
        <View style={{ flex: wide ? 1 : undefined, gap: 4 }}>
          <Headline>Fins</Headline>
          <T color={colors.mid}>Same board, different fins, different board.</T>
        </View>
        <View style={[{ flexDirection: 'row' }, wide && { width: 440 }]}><SearchField testID="search-fins" value={search} onChangeText={setSearch} placeholder={PROMPT} aria-label={PROMPT} /></View>
      </View>
      <PickRow testID="setup" options={SETUPS} picked={setup} onPick={setSetup} />
      <View style={wide && styles.columns}>
        {fins.map((fin) => <View key={fin.id} style={wide && styles.column}><FinRow fin={fin} /></View>)}
      </View>
      {status === 'loading' && fins.length === 0 && <View style={styles.loading} aria-busy aria-label="Loading" />}
      {status === 'failed' && <T style={{ paddingVertical: 20 }}>Couldn't load the fins. Try again in a sec.</T>}
      {status === 'ready' && fins.length === 0 && <T weight="strong" style={{ paddingTop: 20 }}>{typed ? `No “${typed}” yet.` : 'None of those yet.'}</T>}
      <View style={{ flexDirection: 'row', gap: 24 }}>
        {'hasMore' in rest && rest.hasMore && <TextButton testID="more-fins" onPress={more}>Show more</TextButton>}
        <TextButton testID="add-missing-fin" onPress={() => open({ step: 'find-fin' })}>Not here? Add them</TextButton>
      </View>
    </Page>
  );
}

const styles = StyleSheet.create({
  head: { gap: 20, paddingTop: 8, paddingBottom: 12 },
  headWide: { flexDirection: 'row', alignItems: 'flex-end', paddingTop: 32, paddingBottom: 24, gap: 48 },
  loading: { height: 392, marginTop: 12, borderRadius: radius.card, backgroundColor: colors.well },
  columns: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 32 },
  column: { width: (PAGE - 2 * PAD - 64) / 3, flexGrow: 0, flexShrink: 1, minWidth: 220 },
});
