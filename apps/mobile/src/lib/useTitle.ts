import { useCallback } from 'react';
import { Platform } from 'react-native';
import { useFocusEffect } from 'expo-router';

export function useTitle(title?: string): void {
  useFocusEffect(useCallback(() => {
    if (Platform.OS === 'web') document.title = title ? `${title} | Glidr` : "Glidr | It's the board, silly";
  }, [title]));
}
