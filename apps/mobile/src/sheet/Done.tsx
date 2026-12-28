import { StyleSheet, View } from 'react-native';
import { getNextBoards, type Surfer } from '@glidr/data';
import { useAuth } from '../context/AuthContext';
import { ask, useLoad } from '../lib/load';
import { surferPage } from '../lib/pages';
import { share } from '../lib/share';
import { supabase } from '../lib/supabase';
import { plural } from '../lib/words';
import { colors } from '../theme';
import { Button } from '../ui/Button';
import { Pic } from '../ui/Pic';
import { Stars, TapStars } from '../ui/Stars';
import { Display, Small, T } from '../ui/T';
import { BoardRow } from './BoardRow';
import { Ask, Frame } from './Frame';
import { useSheet } from './SheetContext';
import { useMe } from './useMe';

export function Done({ boardId, isNew }: { boardId: string; isNew: boolean }) {
  const { user } = useAuth();
  return user && <Noted boardId={boardId} isNew={isNew} user={user} />;
}

function Noted({ boardId, isNew, user }: { boardId: string; isNew: boolean; user: Surfer }) {
  const { open, close, say } = useSheet();
  const { save, nameField, sizeFields } = useMe(user);
  const loaded = useLoad({
    key: `done/${boardId}/${user.id}`,
    load: async () => {
      const [page, next] = await Promise.all([ask(surferPage(user.id, user.id)), getNextBoards(supabase)]);
      return { ...page!.quiver.find(({ board }) => board.id === boardId)!, count: page!.quiver.length, next };
    },
  });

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
            <Display size="s">{loaded.data.board.name}</Display>
            <Stars rating={loaded.data.opinion.scores.overall_rating} size="m" />
            <T color={colors.mid}>{plural(loaded.data.count, 'board')} in your quiver. One step closer to the magic one. Probably.</T>
          </View>
        </View>
      )}
      {isNew && (
        <Ask>
          {nameField("You're posting as")}
          {sizeFields}
          <Small style={{ marginTop: 12 }}>Size is optional. It puts opinions from surfers your size first.</Small>
        </Ask>
      )}
      {loaded.status === 'ready' && loaded.data.next.length > 0 && (
        <Ask>
          <T weight="strong" style={{ marginBottom: 8 }}>Ridden any of these?</T>
          {loaded.data.next.map((board) => (
            <BoardRow
              key={board.id}
              board={board}
              end={<TapStars testID={`next-${board.id}`} size="m" box={34} onRate={async (rating) => { if (await save()) open({ step: 'rate', boardId: board.id, rating }); }} />}
            />
          ))}
        </Ask>
      )}
    </Frame>
  );
}

const styles = StyleSheet.create({
  pair: { flexDirection: 'row', gap: 12 },
  board: { flexDirection: 'row', alignItems: 'flex-end', gap: 20, paddingBottom: 20 },
});
