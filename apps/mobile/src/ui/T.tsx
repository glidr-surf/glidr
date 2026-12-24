import { Platform, Text, type TextProps } from 'react-native';
import { colors, fonts } from '../theme';

const TIGHTEST_UNCLIPPED = Platform.OS === 'web' ? 0.94 : 1.02;

interface Props extends TextProps {
  size?: number;
  weight?: 'regular' | 'medium' | 'bold';
  color?: string;
  center?: boolean;
  underline?: boolean;
}

export function T({ size = 17, weight = 'regular', color = colors.ink, center, underline, style, ...text }: Props) {
  return (
    <Text
      maxFontSizeMultiplier={1.4}
      {...text}
      style={[
        { fontFamily: fonts[weight], fontSize: size, lineHeight: Math.round(size * 1.45), color },
        center && { textAlign: 'center' },
        underline && { textDecorationLine: 'underline' },
        style,
      ]}
    />
  );
}

export function Small(props: Props) {
  return <T size={14} color={colors.mid} {...props} />;
}

export function Heading(props: Props) {
  return <T weight="bold" role="heading" {...props} />;
}

export function Display({ size = 26, color = colors.ink, style, ...text }: Props) {
  return (
    <Text
      maxFontSizeMultiplier={1}
      {...text}
      style={[{ fontFamily: fonts.display, fontSize: size, lineHeight: Math.round(size * TIGHTEST_UNCLIPPED), letterSpacing: size * 0.01, color }, style]}
    />
  );
}
