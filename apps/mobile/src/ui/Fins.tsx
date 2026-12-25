import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Link } from 'expo-router';
import { Photo } from './Photo';
import Svg, { Path } from 'react-native-svg';
import type { Fin } from '@glidr/data';
import { plural } from '../lib/words';
import { colors, stroke } from '../theme';
import { Icon } from './Icon';
import { lifted } from './Pic';
import { Small, T } from './T';

export function FinPic({ photo, size, name = '' }: { photo?: string; size: number; name?: string }) {
  const [loaded, setLoaded] = useState<string>();
  const ready = photo !== undefined && loaded === photo;
  return (
    <View style={[{ width: size, height: size }, lifted('shelf')]}>
      {photo && <Photo url={photo} alt={name} eager={!!name} ready={ready} onLoad={() => setLoaded(photo)} />}
      {!ready && (
        <Svg width={size} height={size} viewBox="0 0 100 100">
          <Path d="M10 84C22 50 44 18 84 12C88 11 90 15 87 18C73 33 69 58 76 84Z" fill={colors.blank} stroke={colors.ink} strokeWidth={(stroke.ink * 100) / size} strokeLinejoin="round" />
        </Svg>
      )}
    </View>
  );
}

function Rated({ rating, opinionCount }: Pick<Fin, 'rating' | 'opinionCount'>) {
  if (opinionCount === 0) return null;
  return (
    <View style={styles.rated}>
      <Icon name="starFull" size="xs" />
      <Small color={colors.ink} weight="bold">{rating.toFixed(1)}</Small>
      <Small>({opinionCount})</Small>
    </View>
  );
}

export function FinRow({ fin, end, onPress, testID = `fin-${fin.id}` }: { fin: Fin; end?: ReactNode; onPress?: () => void; testID?: string }) {
  const row = (
    <Pressable testID={testID} role={onPress ? 'button' : undefined} onPress={onPress} style={styles.row}>
      <FinPic photo={fin.photo} size={56} />
      <View style={{ flex: 1 }}>
        <T weight="bold">{fin.name}</T>
        <Small>{fin.maker}</Small>
      </View>
      {end ?? <Rated {...fin} />}
    </Pressable>
  );
  return onPress ? row : <Link href={{ pathname: '/fin/[id]', params: { id: fin.id } }} asChild>{row}</Link>;
}

export const surfers = (count: number): ReactNode => <Small>{plural(count, 'surfer')}</Small>;

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: 76, borderTopWidth: stroke.rule, borderTopColor: colors.line },
  rated: { flexDirection: 'row', alignItems: 'center', gap: 4 },
});
