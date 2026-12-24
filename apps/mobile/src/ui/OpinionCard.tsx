import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Link } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { deleteOpinion, voteOnOpinion, type Board, type Opinion } from '@glidr/data';
import { useAuth } from '../context/AuthContext';
import { refreshScreens } from '../lib/load';
import { supabase } from '../lib/supabase';
import { describeSize, isSameSize } from '../lib/surfer';
import { sentence } from '../lib/words';
import { useSheet } from '../sheet/SheetContext';
import { colors } from '../theme';
import { IconButton, TextButton } from './Button';
import { Pic } from './Pic';
import { Stars } from './Stars';
import { Display, Small, T } from './T';

export type Votes = Record<string, 1 | -1>;

export function OpinionCard({ opinion, board, vote, showBoard }: { opinion: Opinion; board: Board; vote?: 1 | -1; showBoard?: boolean }) {
  const { user } = useAuth();
  const { open, say } = useSheet();
  const [deleting, setDeleting] = useState<'no' | 'asked' | 'going'>('no');
  const { tags, scores } = opinion;
  const isMine = opinion.userId === user?.id;
  const size = { height: opinion.userHeight, weight: opinion.userWeight };
  const details = [
    tags.vibe_tag && `Calls it a ${sentence(tags.vibe_tag[0]).replace(/^The /, '').toLowerCase()}`,
    [tags.board_length?.[0], tags.board_volume?.[0]].filter(Boolean).join(', '),
    ...[tags.wave_size, tags.fin_setup, tags.quiver_role].flatMap((tag) => tag ?? []).map(sentence),
  ].filter(Boolean).join(' · ');

  const remove = async () => {
    setDeleting('going');
    try {
      await deleteOpinion(supabase, opinion.id);
      refreshScreens();
      say('Gone. Like it never happened.');
    } catch {
      setDeleting('no');
      say("Couldn't delete that. Try again in a sec.");
    }
  };

  return (
    <View style={styles.card} testID={`opinion-${opinion.id}`}>
      <View style={styles.row}>
        <View style={{ flex: 1 }}>
          {showBoard ? (
            <Link href={{ pathname: '/board/[id]', params: { id: board.id } }}><Display size={26}>{board.name}</Display></Link>
          ) : (
            <>
              <View style={styles.name}>
                <Link href={isMine ? '/you' : { pathname: '/surfer/[id]', params: { id: opinion.userId } }}><T weight="bold">{opinion.username}</T></Link>
                {!isMine && user && isSameSize(size, user) && <Small weight="bold" color={colors.ink} style={styles.tag}>Your size</Small>}
              </View>
              {describeSize(size) !== '' && <Small>{describeSize(size)}</Small>}
            </>
          )}
        </View>
        <Stars rating={scores.overall_rating} size={18} />
      </View>
      {(opinion.text || opinion.photo) && (
        <View style={styles.said}>
          <T style={{ flex: 1 }}>{opinion.text}</T>
          {opinion.photo && <Pic board={board} photo={opinion.photo.url} height={132} />}
        </View>
      )}
      {details !== '' && <Small>{details}</Small>}
      <View style={[styles.row, { minHeight: 44 }]}>
        <Small color={colors.ink} style={{ flex: 1 }}>
          {scores.buy_again === undefined ? '' : scores.buy_again ? 'Would buy it again' : "Wouldn't buy it again"}
        </Small>
        {!isMine && <VoteButtons opinion={opinion} vote={vote} />}
        {isMine && deleting === 'no' && (
          <>
            <TextButton testID="edit-opinion" size={14} onPress={() => open({ step: 'rate', boardId: board.id })}>Edit</TextButton>
            <TextButton testID="delete-opinion" size={14} color={colors.mid} onPress={() => setDeleting('asked')}>Delete</TextButton>
          </>
        )}
        {isMine && deleting !== 'no' && (
          <>
            <TextButton size={14} onPress={() => setDeleting('no')}>Keep it</TextButton>
            <TextButton testID="confirm-delete-opinion" size={14} color={colors.red} onPress={remove}>{deleting === 'going' ? 'Deleting' : 'Delete it'}</TextButton>
          </>
        )}
      </View>
    </View>
  );
}

function VoteButtons({ opinion, vote: saved }: { opinion: Opinion; vote?: 1 | -1 }) {
  const { asMember, say } = useSheet();
  const [choice, setChoice] = useState<1 | -1 | 0 | null>(null);
  const before = saved ?? 0;
  const vote = choice ?? before;

  const cast = (pressed: 1 | -1) => asMember(async (user) => {
    const next = vote === pressed ? 0 : pressed;
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setChoice(next);
    try {
      await voteOnOpinion(supabase, user.id, opinion.id, next);
    } catch {
      setChoice(vote);
      say("That vote didn't go through.");
    }
  });
  const colour = (on: boolean) => (on ? colors.red : colors.mid);

  return (
    <View style={styles.vote}>
      <IconButton testID={`up-${opinion.id}`} name={vote === 1 ? 'upFull' : 'up'} size={18} label="Helpful" color={colour(vote === 1)} onPress={() => cast(1)} />
      <T color={colors.mid}>{opinion.upvotes - opinion.downvotes - before + vote}</T>
      <IconButton testID={`down-${opinion.id}`} name={vote === -1 ? 'downFull' : 'down'} size={18} label="Not helpful" color={colour(vote === -1)} onPress={() => cast(-1)} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { paddingVertical: 24, borderTopWidth: 1, borderTopColor: colors.line },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  name: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  tag: { backgroundColor: colors.yellow, paddingHorizontal: 8, borderRadius: 10, overflow: 'hidden' },
  said: { flexDirection: 'row', alignItems: 'flex-start', gap: 20, marginVertical: 10 },
  vote: { flexDirection: 'row', alignItems: 'center', marginRight: -14 },
});
