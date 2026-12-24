import { Platform, Text, type TextProps } from 'react-native';
import { colors, display, fonts, text, type DisplaySize, type TextSize } from '../theme';
import { useLayout } from './useLayout';

const TIGHTEST_UNCLIPPED = Platform.OS === 'web' ? 0.94 : 1.02;

interface Props extends TextProps {
  size?: TextSize;
  weight?: 'regular' | 'medium' | 'bold';
  color?: string;
  center?: boolean;
  underline?: boolean;
}

export function T({ size = 'body', weight = 'regular', color = colors.ink, center, underline, style, ...props }: Props) {
  return (
    <Text
      maxFontSizeMultiplier={1.4}
      {...props}
      style={[
        { fontFamily: fonts[weight], fontSize: text[size], lineHeight: Math.round(text[size] * 1.45), color },
        center && { textAlign: 'center' },
        underline && { textDecorationLine: 'underline' },
        style,
      ]}
    />
  );
}

export function Small(props: Props) {
  return <T size="small" color={colors.mid} {...props} />;
}

export function Heading(props: Props) {
  return <T weight="bold" role="heading" {...props} />;
}

interface DisplayProps extends TextProps {
  size?: DisplaySize;
  fit?: number;
  color?: string;
}

export function Display({ size = 'm', fit, color = colors.ink, style, ...props }: DisplayProps) {
  const height = Math.min(fit ?? display[size], display.xxl);
  return (
    <Text
      maxFontSizeMultiplier={1}
      {...props}
      style={[{ fontFamily: fonts.display, fontSize: height, lineHeight: Math.round(height * TIGHTEST_UNCLIPPED), letterSpacing: height * 0.01, color }, style]}
    />
  );
}

export function Headline(props: Omit<DisplayProps, 'size'>) {
  const { wide } = useLayout();
  return <Display size={wide ? 'xxl' : 'xl'} role="heading" {...props} />;
}
