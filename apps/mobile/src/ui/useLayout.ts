import { useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BAR } from '../theme';

const PHONE = 760;
const GAP = 16;

export function useLayout() {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const wide = width > PHONE;
  const barBottom = Math.max(GAP, insets.bottom);
  return { width, height, wide, top: insets.top, barBottom, clearBar: wide ? 48 : barBottom + BAR + GAP };
}
