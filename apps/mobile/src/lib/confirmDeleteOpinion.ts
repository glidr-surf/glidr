import { Alert } from 'react-native';
import { deleteOpinion } from '@glidr/data';
import type { Opinion } from '@glidr/data';
import { supabase } from './supabase';
import { markDirty, boardKey, PROFILE_KEY } from './refreshBus';

export function confirmDeleteOpinion(opinion: Opinion, onDeleted: () => void) {
  Alert.alert('Delete Opinion', "Remove this opinion? The board won't miss you either.", [
    { text: 'KEEP IT', style: 'cancel' },
    {
      text: 'DELETE',
      style: 'destructive',
      onPress: async () => {
        try {
          await deleteOpinion(supabase, opinion.id);
          markDirty(boardKey(opinion.boardId), PROFILE_KEY);
          onDeleted();
        } catch {
          Alert.alert("Couldn't delete that opinion", 'Try again in a sec.');
        }
      },
    },
  ]);
}
