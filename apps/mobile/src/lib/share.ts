import { Platform, Share } from 'react-native';

export async function share(path: string, title: string): Promise<'shared' | 'copied'> {
  const url = `https://glidr.surf${path}`;
  if (Platform.OS !== 'web') {
    await Share.share(Platform.OS === 'ios' ? { url } : { message: `${title} ${url}` });
    return 'shared';
  }
  if (navigator.share && navigator.maxTouchPoints > 0) {
    await navigator.share({ title, url }).catch(() => undefined);
    return 'shared';
  }
  await navigator.clipboard.writeText(url);
  return 'copied';
}
