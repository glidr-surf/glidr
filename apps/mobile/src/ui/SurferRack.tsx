import { View } from 'react-native';
import { badgesFor, follow, getBoards, getFollowing, getOpinions, getProfile, getVotes, unfollow, type Board } from '@glidr/data';
import { useAuth } from '../context/AuthContext';
import { drawnLength } from '../lib/dims';
import { refreshScreens, useLoad } from '../lib/load';
import { share } from '../lib/share';
import { supabase } from '../lib/supabase';
import { describeSize } from '../lib/surfer';
import { useTitle } from '../lib/useTitle';
import { plural } from '../lib/words';
import { useSheet } from '../sheet/SheetContext';
import { Button, IconButton } from './Button';
import { OpinionCard, type Votes } from './OpinionCard';
import { Foot, Top, Trouble } from './Page';
import { Rack } from './Rack';
import { Display, Small, T } from './T';
import { useLayout } from './useLayout';

export function SurferRack({ surferId }: { surferId: string }) {
  const { user } = useAuth();
  const { open, say, asMember } = useSheet();
  const { wide, width } = useLayout();
  const isMe = surferId === user?.id;
  const loaded = useLoad(async () => {
    const [surfer, opinions, isFollowed] = await Promise.all([
      getProfile(supabase, surferId),
      getOpinions(supabase, { userId: surferId }),
      user && !isMe ? getFollowing(supabase, user.id).then((follows) => follows.includes(surferId)) : false,
    ]);
    if (!surfer) return null;
    const [boards, votes]: [Board[], Votes] = await Promise.all([
      getBoards(supabase, { ids: opinions.map(({ boardId }) => boardId) }),
      user && !isMe ? getVotes(supabase, user.id, opinions.map(({ id }) => id)) : {},
    ]);
    return { surfer, opinions, boards, votes, isFollowed };
  }, [surferId, user?.id]);
  useTitle(isMe ? 'Your rack' : loaded.status === 'ready' ? loaded.data?.surfer.username : undefined);

  if (loaded.status !== 'ready') return <Trouble state={loaded} />;
  if (!loaded.data) return <Trouble state={null} missing />;

  const { surfer, opinions, boards, votes, isFollowed } = loaded.data;
  const badges = badgesFor(opinions);
  const next = badges.find(({ earned }) => !earned);
  const earned = badges.filter((badge) => badge.earned).map(({ name }) => name).join(', ');
  const magic = opinions.filter(({ scores }) => scores.overall_rating === 5).length;
  const boardOf = new Map(boards.map((board) => [board.id, board]));
  const nameSize = Math.min(wide ? 104 : 64, Math.floor(Math.min(width - 40, 900) / (surfer.username.length * 0.43)));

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
    <Rack
      boards={[...boards].sort((a, b) => drawnLength(a) - drawnLength(b))}
      mine={new Map(opinions.map((opinion) => [opinion.boardId, opinion]))}
      empty={<T style={{ paddingBottom: 24 }}>{isMe ? 'Nothing on it yet. Tap Rate and start with the board you ride most.' : 'Nothing on the rack yet. Probably still waxing up.'}</T>}
      foot={(
        <>
          <View style={{ maxWidth: 680, marginTop: 8 }}>
            {opinions.map((opinion) => {
              const board = boardOf.get(opinion.boardId);
              return board && <OpinionCard key={opinion.id} opinion={opinion} board={board} vote={votes[opinion.id]} showBoard />;
            })}
          </View>
          <Foot />
        </>
      )}
      head={(
        <View style={{ paddingBottom: 36 }}>
          <Top
            end={isMe && (
              <View style={{ flexDirection: 'row' }}>
                <IconButton name="share" label="Share your rack" onPress={tell} />
                <IconButton testID="settings" name="gear" label="Settings" onPress={() => open({ step: 'settings' })} />
              </View>
            )}
          />
          <Display size={nameSize} role="heading" style={{ marginTop: 16 }}>{surfer.username}</Display>
          <T style={{ marginTop: 10 }}>{[plural(opinions.length, 'board'), `${magic} magic`, describeSize(surfer)].filter(Boolean).join(' · ')}</T>
          <Small style={{ marginTop: 4 }}>
            {[earned, isMe && next && `Next: ${next.name}. ${next.howToEarn}`].filter(Boolean).join('. ')}
          </Small>
          {!isMe && (
            <Button testID="follow" small look={isFollowed ? 'quiet' : 'solid'} style={{ alignSelf: 'flex-start', marginTop: 16 }} label={isFollowed ? 'Following' : 'Follow'} onPress={toggleFollow} />
          )}
        </View>
      )}
    />
  );
}
