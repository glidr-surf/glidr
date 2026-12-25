import * as ImagePicker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

export async function pickPhoto(): Promise<string | null> {
  const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
  return picked.assets?.[0]?.uri ?? null;
}

export async function flipPhoto(uri: string): Promise<string> {
  const flipped = await (await ImageManipulator.manipulate(uri).rotate(180).renderAsync()).saveAsync({ format: SaveFormat.WEBP, compress: 0.85 });
  return flipped.uri;
}
