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
import { colors, PAD, PAGE } from '../theme';
import { Badges } from './Badges';
import { Button, IconButton } from './Button';
import { EmptyQuiver } from './EmptyQuiver';
import { OpinionCard } from './OpinionCard';
import { Foot, Top, Trouble } from './Page';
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
  const now = quiver.filter(({ opinion }) => opinion.owned === 'now');
  const past = quiver.filter(({ opinion }) => opinion.owned !== 'now');
  const shown = { now, past, wishlist: [] }[part];
  const boards = part === 'wishlist' ? wishlist : shown.map(({ board }) => board).sort((a, b) => drawnLength(a) - drawnLength(b));
  const parts: { value: Part; label: string }[] = [
    { value: 'now', label: `Quiver ${now.length}` },
    { value: 'past', label: `Past ${past.length}` },
    ...(isMe ? [{ value: 'wishlist' as const, label: `Wishlist ${wishlist.length}` }] : []),
  ];
  const earned = isMe ? badges : badges.filter(({ count, target }) => count >= target);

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

  return (
    <Tiles
      boards={boards}
      mine={new Map(shown.map(({ board, opinion }) => [board.id, opinion]))}
      empty={isMe && part === 'now' && past.length === 0 ? <EmptyQuiver /> : <Nothing part={part} isMe={isMe} />}
      foot={(
        <>
          {shown.length > 0 && <Heading style={{ marginTop: 8, marginBottom: 16 }}>{isMe ? 'What you said' : 'What they said'}</Heading>}
          <View style={[styles.said, wide && styles.saidWide]}>
            {shown.map(({ board, opinion }) => <View key={opinion.id} style={wide && styles.half}><OpinionCard opinion={opinion} board={board} showBoard /></View>)}
          </View>
          <Foot />
        </>
      )}
      head={(
        <View style={{ paddingBottom: 24 }}>
          <Top
            end={isMe && (
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <IconButton name="share" label="Share your quiver" fill={colors.well} onPress={tell} />
                <IconButton testID="settings" name="gear" label="Settings" fill={colors.well} onPress={() => open({ step: 'settings' })} />
              </View>
            )}
          />
          <View style={styles.name}>
            <View style={{ flexShrink: 1 }}>
              <Headline>{surfer.username}</Headline>
              <Small style={{ marginTop: 4 }}>{[plural(quiver.length, 'board'), `${magic} magic`, describeSize(surfer)].filter(Boolean).join(' · ')}</Small>
            </View>
            {!isMe && <Button testID="follow" small look={isFollowed ? 'quiet' : 'main'} label={isFollowed ? 'Following' : 'Follow'} onPress={toggleFollow} />}
          </View>
          <Badges badges={earned} />
          <View style={styles.parts}><Switch testID="quiver" options={parts} picked={part} onPick={setPart} /></View>
        </View>
      )}
    />
  );
}

function Nothing({ part, isMe }: { part: Part; isMe: boolean }) {
  const [title, how] = {
    now: ['No boards right now', isMe ? 'Rate a board you own and it goes in here.' : 'Probably still waxing up.'],
    past: ['No past boards', isMe ? "Boards you've sold or only tried go in here." : 'Never let one go, apparently.'],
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
