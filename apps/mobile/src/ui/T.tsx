import { Text, type TextProps } from 'react-native';
import { colors, display, fonts, PAD, text, type DisplaySize, type TextSize } from '../theme';
import { useLayout } from './useLayout';

const TIGHTEST_UNCLIPPED = 0.94;
const LEADING: Record<TextSize, number> = { tiny: 16, small: 20, body: 24, title: 27, page: 33 };
const TRACKING: Record<TextSize, number> = { tiny: 0, small: 0, body: -0.1, title: -0.4, page: -0.7 };

interface Props extends TextProps {
  size?: TextSize;
  weight?: 'regular' | 'strong' | 'bold';
  color?: string;
  center?: boolean;
}

export function T({ size = 'body', weight = 'regular', color = colors.ink, center, style, ...props }: Props) {
  return (
    <Text
      maxFontSizeMultiplier={1.4}
      {...props}
      style={[
        { fontFamily: fonts[weight], fontSize: text[size], lineHeight: LEADING[size], letterSpacing: TRACKING[size], color },
        center && { textAlign: 'center' },
        style,
      ]}
    />
  );
}

export function Small(props: Props) {
  return <T size="small" color={colors.mid} {...props} />;
}

export function Heading(props: Props) {
  return <T size="title" weight="bold" role="heading" aria-level={2} {...props} />;
}

interface DisplayProps extends TextProps {
  size?: DisplaySize;
  room?: number;
  color?: string;
}

const LETTER_WIDTH = 0.42;

export function Display({ size = 'm', room = Infinity, color = colors.ink, style, children, ...props }: DisplayProps) {
  const longest = Math.max(1, ...String(children).split(/\s+/).map((word) => word.length));
  const height = Math.min(display[size], Math.floor(room / (longest * LETTER_WIDTH)));
  return (
    <Text
      maxFontSizeMultiplier={1}
      {...props}
      style={[{ fontFamily: fonts.display, fontSize: height, lineHeight: Math.round(height * TIGHTEST_UNCLIPPED), letterSpacing: height * 0.005, color }, style]}
    >
      {children}
    </Text>
  );
}

export function Headline({ children, ...props }: Omit<DisplayProps, 'size' | 'room'>) {
  const { wide, width } = useLayout();
  return <Display size={wide ? 'l' : 's'} room={width - 2 * PAD} role="heading" {...props}>{children}</Display>;
}
