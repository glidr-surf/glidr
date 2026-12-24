import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import type { Angle, BoardPage } from '@glidr/data';
import { lifted } from './Pic';
import { Heading, Small } from './T';

const VIEWS: { angle: Angle; name: string; ratio: number }[] = [
  { angle: 'bottom', name: 'Bottom', ratio: 4 },
  { angle: 'side', name: 'Rocker', ratio: 11 },
];

export function Angles({ board, angles }: Pick<BoardPage, 'board' | 'angles'>) {
  const shown = VIEWS.flatMap(({ angle, ...view }) => (angles[angle] ? [{ ...view, url: angles[angle] }] : []));
  if (shown.length === 0) return null;
  return (
    <View style={styles.angles}>
      <View style={styles.head}>
        <Heading style={{ flex: 1 }}>{shown.map(({ name }, index) => (index ? name.toLowerCase() : name)).join(' and ')}</Heading>
        <Small>Photo: {board.shaper}</Small>
      </View>
      {shown.map((view) => <Lying key={view.name} {...view} />)}
    </View>
  );
}

function Lying({ url, name, ratio }: { url: string; name: string; ratio: number }) {
  const [shape, setShape] = useState(ratio);
  return (
    <View style={[{ width: '100%', aspectRatio: shape }, lifted('shelf')]}>
      <Image source={{ uri: url }} style={{ flex: 1 }} contentFit="contain" alt={name} onLoad={({ source }) => setShape(source.width / source.height)} />
    </View>
  );
}

const styles = StyleSheet.create({
  angles: { gap: 20, paddingBottom: 28 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 16 },
});
