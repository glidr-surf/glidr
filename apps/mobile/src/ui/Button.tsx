import type { ReactNode } from 'react';
import { Pressable, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import * as Haptics from 'expo-haptics';
import { colors, TOUCH } from '../theme';
import { Icon, type IconName } from './Icon';
import { T } from './T';

interface Props {
  label: string;
  onPress: () => void;
  look?: 'solid' | 'quiet' | 'line';
  color?: string;
  small?: boolean;
  disabled?: boolean;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}

export function Button({ label, onPress, look = 'solid', color = colors.ink, small, disabled, testID, style }: Props) {
  const press = () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onPress();
  };
  return (
    <Pressable
      testID={testID}
      role="button"
      disabled={disabled}
      onPress={press}
      style={({ pressed }) => [
        styles.button,
        small && styles.small,
        look === 'solid' ? styles.solid : { borderWidth: 1.5, borderColor: color },
        disabled && styles.disabled,
        pressed && styles.pressed,
        style,
      ]}
    >
      <T weight="bold" size={small || look !== 'solid' ? 17 : 19} color={disabled ? colors.mid : look === 'solid' ? colors.white : color}>{label}</T>
    </Pressable>
  );
}

export function IconButton({ name, label, onPress, color, size = 22, testID, style }: {
  name: IconName; label: string; onPress: () => void; color?: string; size?: number; testID?: string; style?: StyleProp<ViewStyle>;
}) {
  return (
    <Pressable testID={testID} role="button" aria-label={label} onPress={onPress} style={({ pressed }) => [styles.icon, pressed && styles.pressed, style]}>
      <Icon name={name} size={size} color={color} />
    </Pressable>
  );
}

export function TextButton({ onPress, color = colors.ink, size = 17, testID, children }: {
  onPress: () => void; color?: string; size?: number; testID?: string; children: ReactNode;
}) {
  return (
    <Pressable testID={testID} role="button" onPress={onPress} style={({ pressed }) => [styles.text, pressed && styles.pressed]}>
      <T size={size} color={color} underline>{children}</T>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { minHeight: 52, paddingHorizontal: 24, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  small: { minHeight: TOUCH, paddingHorizontal: 20 },
  solid: { backgroundColor: colors.red },
  disabled: { backgroundColor: colors.line },
  pressed: { opacity: 0.7 },
  icon: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  text: { minHeight: TOUCH, justifyContent: 'center', alignSelf: 'flex-start' },
});
