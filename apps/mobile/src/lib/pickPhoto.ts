import * as ImagePicker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { photoLifetime } from './photoUrls';

export async function pickPhoto(): Promise<string | null> {
  const keep = photoLifetime();
  const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
  const uri = picked.assets?.[0]?.uri;
  return uri ? keep(uri) : null;
}

export async function flipPhoto(uri: string): Promise<string> {
  const keep = photoLifetime();
  const image = await ImageManipulator.manipulate(uri).rotate(180).renderAsync();
  try {
    const flipped = await image.saveAsync({ format: SaveFormat.WEBP, compress: 0.85 });
    return keep(flipped.uri);
  } finally {
    if ('uri' in image && typeof image.uri === 'string' && image.uri.startsWith('blob:')) URL.revokeObjectURL(image.uri);
  }
}
