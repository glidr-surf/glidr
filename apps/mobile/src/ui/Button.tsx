import type { ReactNode } from 'react';
import { Pressable, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { colors, icon, moves, radius, TALL, TOUCH, type IconSize, type TextSize } from '../theme';
import { Icon, type IconName } from './Icon';
import { T } from './T';

const LOOKS = {
  main: { fill: colors.brand, text: colors.paper },
  quiet: { fill: colors.well, text: colors.ink },
  danger: { fill: colors.red, text: colors.paper },
} as const;

interface Props {
  label: string;
  onPress: () => void;
  look?: keyof typeof LOOKS;
  small?: boolean;
  disabled?: boolean;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}

export function Button({ label, onPress, look = 'main', small, disabled, testID, style }: Props) {
  const { fill, text } = LOOKS[look];
  return (
    <Pressable
      testID={testID}
      role="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.button, small && styles.small, { backgroundColor: disabled ? colors.well : fill }, pressed && styles.pressed, style]}
    >
      <T weight="strong" size={small ? 'small' : 'body'} color={disabled ? colors.faint : text}>{label}</T>
    </Pressable>
  );
}

export function IconButton({ name, label, onPress, color, fill, size = 'm', testID, style, ...state }: {
  name: IconName; label: string; onPress: () => void; color?: string; fill?: string; size?: IconSize; testID?: string; style?: StyleProp<ViewStyle>; 'aria-pressed'?: boolean;
}) {
  return (
    <Pressable
      testID={testID}
      role="button"
      aria-label={label}
      onPress={onPress}
      style={({ pressed }) => [styles.icon, fill ? { backgroundColor: fill } : { margin: (icon[size] - TOUCH) / 2 }, pressed && styles.pressed, style]}
      {...state}
    >
      <Icon name={name} size={size} color={color} />
    </Pressable>
  );
}

export function TextButton({ onPress, color = colors.ink, size = 'small', leads, testID, children }: {
  onPress: () => void; color?: string; size?: TextSize; leads?: boolean; testID?: string; children: ReactNode;
}) {
  return (
    <Pressable testID={testID} role="button" onPress={onPress} style={({ pressed }) => [styles.text, pressed && styles.faded]}>
      <T size={size} weight="strong" color={color}>{children}</T>
      {leads && <Icon name="forward" size="xs" color={colors.faint} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { minHeight: TALL, paddingHorizontal: 24, borderRadius: radius.round, alignItems: 'center', justifyContent: 'center', ...moves, transitionProperty: 'transform, background-color' } as object,
  small: { minHeight: TOUCH, paddingHorizontal: 20 },
  pressed: { transform: [{ scale: 0.97 }] },
  faded: { opacity: 0.5 },
  icon: { width: TOUCH, height: TOUCH, borderRadius: radius.round, alignItems: 'center', justifyContent: 'center', ...moves, transitionProperty: 'transform' } as object,
  text: { flexDirection: 'row', gap: 4, minHeight: TOUCH, alignItems: 'center', alignSelf: 'flex-start' },
});
