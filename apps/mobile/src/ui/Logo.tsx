import Svg, { Path } from 'react-native-svg';
import { colors } from '../theme';
import { LOGO } from './icons';

const HEIGHT = 30;

export function Logo() {
  return (
    <Svg width={(HEIGHT * 128) / 55} height={HEIGHT} viewBox="0 0 128 55" accessibilityLabel="Glidr">
      <Path transform="translate(-2.51 -46.04)" fill={colors.ink} d={LOGO} />
    </Svg>
  );
}
