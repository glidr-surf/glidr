import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { follow, unfollow } from '@glidr/data';
import { useAuth } from '../context/AuthContext';
import { drawnLength } from '../lib/dims';
import { refreshScreens, useLoad } from '../lib/load';
import { surferPage } from '../lib/pages';
import { share } from '../lib/share';
import { supabase } from '../lib/supabase';
import { describeSize } from '../lib/surfer';
import { useTitle } from '../lib/useTitle';
import { plural } from '../lib/words';
import { useSheet } from '../sheet/SheetContext';
import { SafetyControls } from '../sheet/Safety';
import { colors, PAD, PAGE } from '../theme';
import { Badges } from './Badges';
import { Button, IconButton } from './Button';
import { EmptyQuiver } from './EmptyQuiver';
import { OpinionCard } from './OpinionCard';
import { Foot, Page, Section, Top, Trouble } from './Page';
import { Switch } from './Picks';
import { Heading, Headline, Small, T } from './T';
import { Tiles } from './Tiles';
import { useLayout } from './useLayout';

type Part = 'now' | 'past' | 'wishlist';

export function SurferQuiver({ surferId }: { surferId: string }) {
  const { user } = useAuth();
  const { open, say, asMember } = useSheet();
  const { wide } = useLayout();
  const isMe = surferId === user?.id;
  const loaded = useLoad(surferPage(surferId, user?.id));
  const [part, setPart] = useState<Part>('now');
  useTitle(isMe ? 'Your quiver' : loaded.status === 'ready' ? loaded.data?.surfer.username : undefined);

  if (loaded.status !== 'ready') return <Trouble state={loaded} />;
  if (!loaded.data) return <Trouble state={null} missing />;

  const { surfer, magic, badges, quiver, wishlist, isFollowed } = loaded.data;

  const tell = async () => { if ((await share(`/surfer/${surferId}`, `${surfer.username} on Glidr`)) === 'copied') say('Link copied'); };
  const toggleFollow = () => asMember(async (me) => {
    if (me.id === surferId) return;
    try {
      await (isFollowed ? unfollow : follow)(supabase, me.id, surferId);
      refreshScreens();
    } catch {
      say("That didn't go through. Try again in a sec.");
    }
  });

  if (!isMe) return <Page>
    <Headline>{surfer.username}</Headline>
    <Small>{[plural(quiver.length, 'board opinion'), describeSize(surfer)].filter(Boolean).join(' · ')}</Small>
    <View style={{ alignItems: 'flex-start', marginTop: 16 }}>
      <Button testID="follow" small look={isFollowed ? 'quiet' : 'main'} label={isFollowed ? 'Following' : 'Follow'} onPress={toggleFollow} />
      <SafetyControls target={{ kind: 'surfer', id: surferId, userId: surferId, username: surfer.username }} />
    </View>
    <Section title="Public board opinions">
      <View style={[styles.said, wide && styles.saidWide]}>
        {quiver.map(({ board, opinion }) => <View key={opinion.id} style={wide && styles.half}><OpinionCard opinion={opinion} board={board} showBoard /></View>)}
        {!quiver.length && <Small>No board opinions yet.</Small>}
      </View>
    </Section>
  </Page>;

  const now = quiver.filter(({ opinion }) => opinion.owned === 'now');
  const past = quiver.filter(({ opinion }) => opinion.owned !== 'now');
  const shown = { now, past, wishlist: [] }[part];
  const boards = part === 'wishlist' ? wishlist : shown.map(({ board }) => board).sort((a, b) => drawnLength(a) - drawnLength(b));
  const parts: { value: Part; label: string }[] = [
    { value: 'now', label: `Quiver ${now.length}` },
    { value: 'past', label: `Past ${past.length}` },
    { value: 'wishlist', label: `Wishlist ${wishlist.length}` },
  ];
  return (
    <Tiles
      boards={boards}
      mine={new Map(shown.map(({ board, opinion }) => [board.id, opinion]))}
      empty={part === 'now' && past.length === 0 ? <EmptyQuiver /> : <Nothing part={part} />}
      foot={(
        <>
          {shown.length > 0 && <Heading style={{ marginTop: 8, marginBottom: 16 }}>What you said</Heading>}
          <View style={[styles.said, wide && styles.saidWide]}>
            {shown.map(({ board, opinion }) => <View key={opinion.id} style={wide && styles.half}><OpinionCard opinion={opinion} board={board} showBoard /></View>)}
          </View>
          <Foot />
        </>
      )}
      head={(
        <View style={{ paddingBottom: 24 }}>
          <Top
            end={(
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <IconButton name="share" label="Share your public opinions" fill={colors.well} onPress={tell} />
                <IconButton testID="settings" name="gear" label="Settings" fill={colors.well} onPress={() => open({ step: 'settings' })} />
              </View>
            )}
          />
          <View style={styles.name}>
            <View style={{ flexShrink: 1 }}>
              <Headline>{surfer.username}</Headline>
              <Small style={{ marginTop: 4 }}>{[plural(quiver.length, 'board'), `${magic} magic`, describeSize(user!)].filter(Boolean).join(' · ')}</Small>
            </View>
          </View>
          <Badges badges={badges} />
          <Small>Your quiver, past boards and wishlist are private. Others can see your published opinions.</Small>
          <View style={styles.parts}><Switch testID="quiver" options={parts} picked={part} onPick={setPart} /></View>
        </View>
      )}
    />
  );
}

function Nothing({ part }: { part: Part }) {
  const [title, how] = {
    now: ['No boards right now', 'Rate a board you own and it goes in here.'],
    past: ['No past boards', "Boards you've sold or only tried go in here."],
    wishlist: ['No wishes yet', 'Bookmark a board you want to try and it goes in here.'],
  }[part];
  return <View style={styles.nothing}><T weight="strong">{title}</T><T color={colors.mid}>{how}</T></View>;
}

const styles = StyleSheet.create({
  name: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 16, marginTop: 8 },
  parts: { maxWidth: 440, width: '100%' },
  said: { gap: 12 },
  saidWide: { flexDirection: 'row', flexWrap: 'wrap' },
  half: { flexBasis: '45%', flexGrow: 1, maxWidth: (PAGE - 2 * PAD - 12) / 2 },
  nothing: { gap: 4, paddingVertical: 24 },
});
