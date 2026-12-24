import type { ReactNode } from 'react';
import { Pressable, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import * as Haptics from 'expo-haptics';
import { colors, icon, radius, stroke, TALL, TOUCH, type IconSize, type TextSize } from '../theme';
import { Icon, type IconName } from './Icon';
import { T } from './T';

const ICON_BOX = 48;

interface Props {
  label: string;
  onPress: () => void;
  look?: 'solid' | 'quiet';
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
        look === 'solid' ? styles.solid : { borderWidth: stroke.ink, borderColor: color },
        disabled && styles.disabled,
        pressed && styles.pressed,
        style,
      ]}
    >
      <T weight="bold" size={small || look !== 'solid' ? 'body' : 'large'} color={disabled ? colors.mid : look === 'solid' ? colors.white : color}>{label}</T>
    </Pressable>
  );
}

export function IconButton({ name, label, onPress, color, size = 'm', edge, testID, style }: {
  name: IconName; label: string; onPress: () => void; color?: string; size?: IconSize; edge?: 'Left' | 'Right'; testID?: string; style?: StyleProp<ViewStyle>;
}) {
  return (
    <Pressable testID={testID} role="button" aria-label={label} onPress={onPress} style={({ pressed }) => [styles.icon, edge && { [`margin${edge}`]: (icon[size] - ICON_BOX) / 2 }, pressed && styles.pressed, style]}>
      <Icon name={name} size={size} color={color} />
    </Pressable>
  );
}

export function TextButton({ onPress, color = colors.ink, size = 'body', testID, children }: {
  onPress: () => void; color?: string; size?: TextSize; testID?: string; children: ReactNode;
}) {
  return (
    <Pressable testID={testID} role="button" onPress={onPress} style={({ pressed }) => [styles.text, pressed && styles.pressed]}>
      <T size={size} color={color} underline>{children}</T>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { minHeight: TALL, paddingHorizontal: 28, borderRadius: radius.round, alignItems: 'center', justifyContent: 'center' },
  small: { minHeight: TOUCH, paddingHorizontal: 20 },
  solid: { backgroundColor: colors.red },
  disabled: { backgroundColor: colors.line },
  pressed: { opacity: 0.7 },
  icon: { width: ICON_BOX, height: ICON_BOX, alignItems: 'center', justifyContent: 'center' },
  text: { minHeight: TOUCH, justifyContent: 'center', alignSelf: 'flex-start' },
});
