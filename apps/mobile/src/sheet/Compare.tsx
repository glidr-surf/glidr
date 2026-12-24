import { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import type { Board } from '@glidr/data';
import { useBoards } from '../lib/useBoards';
import { T } from '../ui/T';
import { BoardRow } from './BoardRow';
import { Frame, SearchField } from './Frame';
import { useSheet } from './SheetContext';

export function Compare({ board, side }: { board: Board; side: 0 | 1 }) {
  const router = useRouter();
  const { close } = useSheet();
  const [search, setSearch] = useState('');
  const { boards, status } = useBoards({ search, type: search ? undefined : board.type });
  const rivals = boards.filter(({ id }) => id !== board.id);

  const compare = (rival: Board) => {
    const pair = side === 0 ? [rival.id, board.id] : [board.id, rival.id];
    close();
    router.navigate({ pathname: '/compare/[pair]', params: { pair: pair.join('-vs-') } });
  };

  return (
    <Frame title={`${board.name} against what?`} fixed={<SearchField testID="find-rival" value={search} onChangeText={setSearch} />}>
      <View style={{ minHeight: 320 }}>
        {rivals.map((rival) => <BoardRow key={rival.id} board={rival} onPress={() => compare(rival)} />)}
        {rivals.length === 0 && status !== 'loading' && (
          <T style={{ paddingVertical: 20 }}>{status === 'failed' ? "Couldn't load the boards. Try again in a sec." : 'No board by that name yet.'}</T>
        )}
      </View>
    </Frame>
  );
}
