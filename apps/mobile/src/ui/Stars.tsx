import { Pressable, StyleSheet, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { colors, icon, type IconSize } from '../theme';
import { Icon } from './Icon';

const FIVE = [1, 2, 3, 4, 5] as const;

export type Rating = (typeof FIVE)[number];

export function Stars({ rating, size = 's' }: { rating: number; size?: IconSize }) {
  return (
    <View style={styles.row} role="img" aria-label={`${rating} out of 5`}>
      {FIVE.map((star) => (
        <View key={star} style={star > Math.round(rating) && styles.empty}><Icon name="starFull" size={size} /></View>
      ))}
    </View>
  );
}

export function TapStars({ rating = 0, size = 'l', box = 52, onRate, testID = 'star' }: {
  rating?: number; size?: IconSize; box?: number; onRate: (rating: Rating) => void; testID?: string;
}) {
  const rate = (star: Rating) => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    onRate(star);
  };
  return (
    <View style={[styles.tap, { marginLeft: (icon[size] - box) / 2 }]} role="group" aria-label="Your rating">
      {FIVE.map((star) => (
        <Pressable
          key={star}
          testID={`${testID}-${star}`}
          role="button"
          aria-label={star === 1 ? '1 star' : `${star} stars`}
          onPress={() => rate(star)}
          style={[styles.star, { width: box, height: Math.max(48, box) }]}
        >
          <Icon name={star <= rating ? 'starFull' : 'star'} size={size} color={star <= rating ? colors.red : colors.ink} />
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 4 },
  empty: { opacity: 0.2 },
  tap: { flexDirection: 'row' },
  star: { alignItems: 'center', justifyContent: 'center' },
});
