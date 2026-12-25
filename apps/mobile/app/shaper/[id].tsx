import { View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { getBoards, searchBoards } from '@glidr/data';
import { useCatalogue } from '../../src/lib/catalogue';
import { drawnLength } from '../../src/lib/dims';
import { lastKnown, useLoad } from '../../src/lib/load';
import { shaper as oneShaper, shapers } from '../../src/lib/pages';
import { share } from '../../src/lib/share';
import { supabase } from '../../src/lib/supabase';
import { useTitle } from '../../src/lib/useTitle';
import { plural } from '../../src/lib/words';
import { useSheet } from '../../src/sheet/SheetContext';
import { IconButton } from '../../src/ui/Button';
import { Foot, Top, Trouble } from '../../src/ui/Page';
import { Rack } from '../../src/ui/Rack';
import { Headline, Small, T } from '../../src/ui/T';
import { useLayout } from '../../src/ui/useLayout';

const MOST_BOARDS = 300;

export default function ShaperPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { say } = useSheet();
  const { wide } = useLayout();
  const catalogue = useCatalogue();
  const known = lastKnown(shapers)?.find((shaper) => shaper.id === id);
  const fresh = useLoad(oneShaper(id));
  const listed = useLoad({ key: `shaper/${id}/boards/${catalogue !== null}`, load: async () => (catalogue ? [] : getBoards(supabase, { shaperId: id, limit: MOST_BOARDS })) });
  const shaper = fresh.status === 'ready' && fresh.data ? fresh.data : known;
  useTitle(shaper?.name);

  if (!shaper) return fresh.status === 'ready' ? <Trouble state={null} missing /> : <Trouble state={fresh} />;
  if (!catalogue && listed.status !== 'ready') return <Trouble state={listed} />;
  const boards = (catalogue ? searchBoards(catalogue.boards, { shaperId: id }) : listed.status === 'ready' ? [...listed.data] : [])
    .sort((a, b) => drawnLength(a) - drawnLength(b));
  const numbers = [
    plural(boards.length, 'board'),
    ...(shaper.opinionCount ? [plural(shaper.opinionCount, 'opinion'), `${shaper.avgRating.toFixed(1)} average`] : []),
  ].join(' · ');
  const tell = async () => { if ((await share(`/shaper/${id}`, shaper.name)) === 'copied') say('Link copied'); };

  return (
    <Rack
      boards={boards}
      foot={<Foot />}
      head={(
        <View style={{ paddingBottom: 40 }}>
          <Top end={<IconButton name="share" label="Share this shaper" onPress={tell} />} />
          <Headline style={{ marginTop: 16 }}>{shaper.name}</Headline>
          {shaper.location && <T style={{ marginTop: 12 }}>{shaper.location}</T>}
          {shaper.bio && <T style={{ marginTop: 12, maxWidth: 580 }}>{shaper.bio}</T>}
          <Small style={{ marginTop: 12 }}>{numbers}</Small>
        </View>
      )}
    />
  );
}
