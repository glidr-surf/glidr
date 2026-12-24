import { StyleSheet, View } from 'react-native';
import { getShapers } from '@glidr/data';
import { useLoad } from '../src/lib/load';
import { supabase } from '../src/lib/supabase';
import { useTitle } from '../src/lib/useTitle';
import { colors } from '../src/theme';
import { Page, Row, Trouble } from '../src/ui/Page';
import { Display, T } from '../src/ui/T';
import { useLayout } from '../src/ui/useLayout';

export default function ShapersPage() {
  useTitle('Shapers');
  const { wide } = useLayout();
  const loaded = useLoad(() => getShapers(supabase), []);
  if (loaded.status !== 'ready') return <Trouble state={loaded} />;

  const shapers = [...loaded.data].sort((a, b) => a.name.localeCompare(b.name));
  return (
    <Page>
      <View style={styles.head}>
        <Display size={wide ? 104 : 58} role="heading">Shapers</Display>
        <T style={{ marginTop: 12 }}>{shapers.length} of them. Missing one? Add their board and they're in.</T>
      </View>
      <View style={wide && styles.columns}>
        {shapers.map(({ id, name, boardCount }) => (
          <View key={id} style={wide && styles.column}>
            <Row href={{ pathname: '/shaper/[id]', params: { id } }}>
              <T weight="bold" style={{ flex: 1 }}>{name}</T>
              <T color={colors.mid}>{boardCount}</T>
            </Row>
          </View>
        ))}
      </View>
    </Page>
  );
}

const styles = StyleSheet.create({
  head: { paddingTop: 16, paddingBottom: 32 },
  columns: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 48 },
  column: { width: '30%' },
});
