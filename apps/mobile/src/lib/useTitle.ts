import { useCallback } from 'react';
import { useFocusEffect } from 'expo-router';

export function useTitle(title?: string): void {
  useFocusEffect(useCallback(() => {
    document.title = title ? `${title} | Glidr` : "Glidr | It's the board, silly";
  }, [title]));
}
