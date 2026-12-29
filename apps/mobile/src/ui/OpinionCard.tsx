import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Link } from 'expo-router';
import { deleteOpinion, setOwned, voteOnOpinion, type Board, type Opinion, type Owned } from '@glidr/data';
import { refreshEverything } from '../lib/catalogue';
import { supabase } from '../lib/supabase';
import { refreshScreens } from '../lib/load';
import { describeSize } from '../lib/surfer';
import { OWNED, sentence } from '../lib/words';
import { useSheet } from '../sheet/SheetContext';
import { SafetyControls } from '../sheet/Safety';
import { colors, radius } from '../theme';
import { IconButton, TextButton } from './Button';
import { Switch } from './Picks';
import { Pic } from './Pic';
import { Stars } from './Stars';
import { Small, T } from './T';

export function OpinionCard({ opinion, board, showBoard }: { opinion: Opinion; board: Board; showBoard?: boolean }) {
  const { open, say } = useSheet();
  const [deleting, setDeleting] = useState<'no' | 'asked' | 'going'>('no');
  const { tags, scores, isMine } = opinion;
  const [owned, setOwnedHere] = useState(opinion.owned);
  const size = describeSize(opinion);
  const details = [
    [tags.board_length?.[0], tags.board_volume?.[0]].filter(Boolean).join(', '),
    tags.construction?.[0],
    isMine && !showBoard && owned !== 'now' && OWNED.find(({ value }) => value === owned)?.label,
    ...[tags.wave_size, tags.fin_setup, tags.quiver_role].flatMap((tag) => tag ?? []).map(sentence),
  ].filter(Boolean).join(' · ');

  const remove = async () => {
    setDeleting('going');
    try {
      await deleteOpinion(supabase, opinion.id);
      refreshEverything();
      say('Gone. Like it never happened.');
    } catch {
      setDeleting('no');
      say("Couldn't delete that. Try again in a sec.");
    }
  };

  const move = async (next: Owned) => {
    setOwnedHere(next);
    try {
      await setOwned(supabase, opinion.id, next);
      refreshScreens();
    } catch {
      setOwnedHere(owned);
      say("That didn't go through. Try again in a sec.");
    }
  };

  return (
    <View style={styles.card} testID={`opinion-${opinion.id}`}>
      <View style={styles.row}>
        <View style={{ flex: 1 }}>
          {showBoard ? (
            <Link href={{ pathname: '/board/[id]', params: { id: board.id } }}><T weight="strong">{board.name}</T></Link>
          ) : (
            <>
              <View style={styles.name}>
                <Link href={isMine ? '/you' : { pathname: '/surfer/[id]', params: { id: opinion.userId } }}><T weight="strong">{opinion.username}</T></Link>
                {opinion.isMySize && <T size="tiny" weight="strong" color={colors.deep} style={styles.tag}>Your size</T>}
              </View>
              {size !== '' && <Small>{size}</Small>}
            </>
          )}
        </View>
        <Stars rating={scores.overall_rating} size="xs" />
      </View>
      {(opinion.text || opinion.photo) && (
        <View style={styles.said}>
          <T style={{ flex: 1 }}>{opinion.text}</T>
          {opinion.photo && <View style={{ width: 88, alignItems: 'center' }}><Pic board={board} photo={opinion.photo.url} height={132} /></View>}
        </View>
      )}
      {details !== '' && <Small>{details}</Small>}
      {opinion.fin && (
        <Link href={{ pathname: '/fin/[id]', params: { id: opinion.fin.id } }}><Small weight="strong">{opinion.fin.maker} {opinion.fin.name}</Small></Link>
      )}
      {isMine && showBoard && <Switch testID={`owned-${opinion.id}`} options={OWNED} picked={owned} onPick={(next) => void move(next)} />}
      <View style={[styles.row, { minHeight: 44 }]}>
        <Small color={colors.ink} style={{ flex: 1 }}>
          {scores.buy_again === undefined ? '' : scores.buy_again ? 'Would buy it again' : "Wouldn't buy it again"}
        </Small>
        {!isMine && <VoteButtons opinion={opinion} />}
        {isMine && deleting === 'no' && (
          <>
            <TextButton testID="edit-opinion" size="small" onPress={() => open({ step: 'rate', boardId: board.id })}>Edit</TextButton>
            <TextButton testID="delete-opinion" size="small" color={colors.mid} onPress={() => setDeleting('asked')}>Delete</TextButton>
          </>
        )}
        {isMine && deleting !== 'no' && (
          <>
            <TextButton size="small" onPress={() => setDeleting('no')}>Keep it</TextButton>
            <TextButton testID="confirm-delete-opinion" size="small" color={colors.red} onPress={remove}>{deleting === 'going' ? 'Deleting' : 'Delete it'}</TextButton>
          </>
        )}
      </View>
      {!isMine && <SafetyControls target={{ kind: 'board', id: opinion.id, userId: opinion.userId, username: opinion.username }} />}
    </View>
  );
}

function VoteButtons({ opinion }: { opinion: Opinion }) {
  const { asMember, say } = useSheet();
  const [choice, setChoice] = useState<1 | -1 | 0 | null>(null);
  const vote = choice ?? opinion.myVote;

  const cast = (pressed: 1 | -1) => asMember(async (user) => {
    const next = vote === pressed ? 0 : pressed;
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
      <IconButton testID={`up-${opinion.id}`} name={vote === 1 ? 'upFull' : 'up'} size="s" label="Helpful" color={colour(vote === 1)} onPress={() => cast(1)} />
      <T color={colors.mid}>{opinion.votes - opinion.myVote + vote}</T>
      <IconButton testID={`down-${opinion.id}`} name={vote === -1 ? 'downFull' : 'down'} size="s" label="Not helpful" color={colour(vote === -1)} onPress={() => cast(-1)} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { padding: 20, gap: 8, borderRadius: radius.card, backgroundColor: colors.well },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  name: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  tag: { backgroundColor: colors.yellow, paddingHorizontal: 8, paddingVertical: 2, borderRadius: radius.round, overflow: 'hidden' },
  said: { flexDirection: 'row', alignItems: 'flex-start', gap: 20, marginVertical: 4 },
  vote: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingRight: 4 },
});
