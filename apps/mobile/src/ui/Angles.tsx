import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Photo } from './Photo';
import type { Angle, BoardPage } from '@glidr/data';
import { lifted } from './Pic';
import { colors, radius } from '../theme';
import { Section } from './Page';
import { ProductCredit } from './ProductCredit';

const VIEWS: { angle: Angle; name: string; ratio: number }[] = [
  { angle: 'bottom', name: 'Bottom', ratio: 4 },
  { angle: 'side', name: 'Rocker', ratio: 11 },
];

export function Angles({ board, angles }: Pick<BoardPage, 'board' | 'angles'>) {
  const shown = VIEWS.flatMap(({ angle, ...view }) => (angles[angle] ? [{ ...view, url: angles[angle] }] : []));
  if (shown.length === 0) return null;
  return (
    <Section title={shown.map(({ name }, index) => (index ? name.toLowerCase() : name)).join(' and ')}>
      <View style={styles.well}>{shown.map((view) => <Lying key={view.name} {...view} />)}</View>
      <ProductCredit maker={board.shaper} name={board.name} source={board.sourceUrl} />
    </Section>
  );
}

function Lying({ url, name, ratio }: { url: string; name: string; ratio: number }) {
  const [shape, setShape] = useState(ratio);
  return (
    <View style={[{ width: '100%', aspectRatio: shape }, lifted('shelf')]}>
      <Photo url={url} alt={name} onLoad={setShape} />
    </View>
  );
}

const styles = StyleSheet.create({
  well: { gap: 24, paddingHorizontal: 20, paddingVertical: 24, borderRadius: radius.card, backgroundColor: colors.well },
});
