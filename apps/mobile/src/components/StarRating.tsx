import { View, Pressable, StyleSheet } from 'react-native';
import { Star } from 'phosphor-react-native';
import * as Haptics from 'expo-haptics';
import { colors } from '../theme/colors';

export const RATINGS = [1, 2, 3, 4, 5] as const;
export type Rating = (typeof RATINGS)[number];

interface StarRatingProps {
  value: Rating | undefined;
  onChange: (v: Rating) => void;
  size?: number;
  color?: string;
  testIDPrefix?: string;
}

export function StarRating({ value, onChange, size = 44, color = colors.yellow, testIDPrefix }: StarRatingProps) {
  return (
    <View style={styles.row}>
      {RATINGS.map((i) => (
        <Pressable
          key={i}
          testID={testIDPrefix ? `${testIDPrefix}-${i}` : undefined}
          hitSlop={6}
          accessibilityRole="button"
          accessibilityLabel={`Rate ${i} of 5`}
          onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); onChange(i); }}
          style={({ pressed }) => (pressed ? styles.pressed : undefined)}
        >
          <Star size={size} color={color} weight={value && i <= value ? 'fill' : 'regular'} />
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  pressed: { transform: [{ scale: 0.9 }] },
});
