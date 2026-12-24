import Svg, { Path } from 'react-native-svg';
import { colors, icon, type IconSize } from '../theme';
import { ICONS } from './icons';

export type IconName = keyof typeof ICONS;

export function Icon({ name, size = 'm', color = colors.ink }: { name: IconName; size?: IconSize; color?: string }) {
  return (
    <Svg width={icon[size]} height={icon[size]} viewBox="0 0 256 256">
      <Path d={ICONS[name]} fill={color} />
    </Svg>
  );
}
