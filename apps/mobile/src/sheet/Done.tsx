import { StyleSheet, View } from 'react-native';
import { getBoard, getBoards, getOpinions, type User } from '@glidr/data';
import { useAuth } from '../context/AuthContext';
import { useLoad } from '../lib/load';
import { share } from '../lib/share';
import { supabase } from '../lib/supabase';
import { plural } from '../lib/words';
import { colors } from '../theme';
import { Button } from '../ui/Button';
import { Pic } from '../ui/Pic';
import { Stars, TapStars } from '../ui/Stars';
import { Display, Heading, Small, T } from '../ui/T';
import { BoardRow } from './BoardRow';
import { Ask, Frame } from './Frame';
import { useSheet } from './SheetContext';
import { useMe } from './useMe';

const SUGGESTIONS = 3;

export function Done({ boardId, isNew }: { boardId: string; isNew: boolean }) {
  const { user } = useAuth();
  return user && <Noted boardId={boardId} isNew={isNew} user={user} />;
}

function Noted({ boardId, isNew, user }: { boardId: string; isNew: boolean; user: User }) {
  const { open, close, say } = useSheet();
  const { save, nameField, sizeFields } = useMe(user);
  const loaded = useLoad(async () => {
    const [board, mine, popular] = await Promise.all([
      getBoard(supabase, boardId),
      getOpinions(supabase, { userId: user.id }),
      getBoards(supabase, { limit: 40 }),
    ]);
    const next = popular.filter(({ id }) => !mine.some((opinion) => opinion.boardId === id)).slice(0, SUGGESTIONS);
    return { board: board!, opinion: mine.find((opinion) => opinion.boardId === boardId)!, count: mine.length, next };
  }, [boardId, user.id]);

  const leave = async () => { if (await save()) close(); };
  const tell = async () => { if ((await share(`/board/${boardId}`, 'My opinion on Glidr')) === 'copied') { close(); say('Link copied'); } };

  return (
    <Frame
      title="Noted."
      foot={(
        <View style={styles.pair}>
          <Button look="quiet" style={{ flex: 1 }} label="Share it" onPress={tell} />
          <Button testID="done" style={{ flex: 1 }} label="Done" onPress={leave} />
        </View>
      )}
    >
      {loaded.status === 'ready' && (
        <View style={styles.board}>
          <Pic board={loaded.data.board} photo={loaded.data.opinion.photo?.url ?? loaded.data.board.photo?.url} height={150} />
          <View style={{ flex: 1, gap: 8 }}>
            <Display size={40}>{loaded.data.board.name}</Display>
            <Stars rating={loaded.data.opinion.scores.overall_rating} size={24} />
            <T color={colors.mid}>{plural(loaded.data.count, 'board')} on your rack. One step closer to the magic one. Probably.</T>
          </View>
        </View>
      )}
      {isNew && (
        <Ask>
          {nameField("You're posting as")}
          {sizeFields}
          <Small style={{ marginTop: 10 }}>Size is optional. It puts opinions from surfers your size first.</Small>
        </Ask>
      )}
      {loaded.status === 'ready' && loaded.data.next.length > 0 && (
        <Ask>
          <Heading style={{ marginBottom: 8 }}>Ridden any of these?</Heading>
          {loaded.data.next.map((board) => (
            <BoardRow
              key={board.id}
              board={board}
              end={<TapStars testID={`next-${board.id}`} size={22} box={34} onRate={async (rating) => { if (await save()) open({ step: 'rate', boardId: board.id, rating }); }} />}
            />
          ))}
        </Ask>
      )}
    </Frame>
  );
}

const styles = StyleSheet.create({
  pair: { flexDirection: 'row', gap: 10 },
  board: { flexDirection: 'row', alignItems: 'flex-end', gap: 20, paddingBottom: 20 },
});
