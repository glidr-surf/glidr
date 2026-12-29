import { useCallback } from 'react';
import { useFocusEffect, usePathname } from 'expo-router';

export function useTitle(title?: string): void {
  const path = usePathname();
  useFocusEffect(useCallback(() => {
    document.title = title ? `${title} | Glidr` : "Glidr | It's the board, silly";
    document.querySelector?.('link[rel=canonical]')?.setAttribute('href', `https://glidr.surf${path}`);
  }, [title, path]));
}
