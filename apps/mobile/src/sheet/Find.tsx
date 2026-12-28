import { useState } from 'react';
import { View } from 'react-native';
import { TextButton } from '../ui/Button';
import { colors } from '../theme';
import { T } from '../ui/T';
import { useBoards } from '../lib/useBoards';
import { BoardRow } from './BoardRow';
import { Frame, SearchField } from './Frame';
import { useSheet } from './SheetContext';

export function Find() {
  const { open } = useSheet();
  const [search, setSearch] = useState('');
  const { boards, status } = useBoards({ search });

  return (
    <Frame title="What did you ride?" fixed={<SearchField testID="find-board" value={search} onChangeText={setSearch} autoFocus />}>
      <View style={{ minHeight: 320 }}>
        <TextButton leads testID="rate-fins" color={colors.mid} onPress={() => open({ step: 'find-fin' })}>Rate fins instead</TextButton>
        {status === 'failed' && <T style={{ paddingVertical: 20 }}>Couldn't load the boards. Try again in a sec.</T>}
        {boards.map((board) => <BoardRow key={board.id} board={board} onPress={() => open({ step: 'rate', boardId: board.id })} />)}
        <TextButton testID="add-board" onPress={() => open({ step: 'add', name: search.trim() })}>
          {search.trim() ? `Add “${search.trim()}”` : 'Not here? Add it'}
        </TextButton>
      </View>
    </Frame>
  );
}
