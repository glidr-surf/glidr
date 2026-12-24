import { View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { getBoards, getShaper } from '@glidr/data';
import { drawnLength } from '../../src/lib/dims';
import { useLoad } from '../../src/lib/load';
import { share } from '../../src/lib/share';
import { supabase } from '../../src/lib/supabase';
import { useTitle } from '../../src/lib/useTitle';
import { plural } from '../../src/lib/words';
import { useSheet } from '../../src/sheet/SheetContext';
import { IconButton } from '../../src/ui/Button';
import { Foot, Top, Trouble } from '../../src/ui/Page';
import { Rack } from '../../src/ui/Rack';
import { Display, Small, T } from '../../src/ui/T';
import { useLayout } from '../../src/ui/useLayout';

const MOST_BOARDS = 300;

export default function ShaperPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { say } = useSheet();
  const { wide } = useLayout();
  const loaded = useLoad(async () => {
    const [shaper, boards] = await Promise.all([getShaper(supabase, id), getBoards(supabase, { shaperId: id, limit: MOST_BOARDS })]);
    return shaper && { shaper, boards: boards.sort((a, b) => drawnLength(a) - drawnLength(b)) };
  }, [id]);
  useTitle(loaded.status === 'ready' ? loaded.data?.shaper.name : undefined);

  if (loaded.status !== 'ready') return <Trouble state={loaded} />;
  if (!loaded.data) return <Trouble state={null} missing />;

  const { shaper, boards } = loaded.data;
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
          <Display size={wide ? 104 : 58} role="heading" style={{ marginTop: 16 }}>{shaper.name}</Display>
          {shaper.location && <T style={{ marginTop: 10 }}>{shaper.location}</T>}
          {shaper.bio && <T style={{ marginTop: 12, maxWidth: 580 }}>{shaper.bio}</T>}
          <Small style={{ marginTop: 12 }}>{numbers}</Small>
        </View>
      )}
    />
  );
}
