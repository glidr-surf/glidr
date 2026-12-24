import { Pressable, StyleSheet, View } from 'react-native';
import { usePathname, useRouter } from 'expo-router';
import { useSheet } from '../sheet/SheetContext';
import { BAR, colors } from '../theme';
import { Icon, type IconName } from './Icon';
import { T } from './T';
import { useLayout } from './useLayout';

export function Bar() {
  const { wide, barBottom } = useLayout();
  const { open } = useSheet();
  const router = useRouter();
  const path = usePathname();
  if (wide) return null;

  const boardId = path.match(/^\/board\/([^/]+)$/)?.[1];
  const home = () => { if (router.canDismiss()) router.dismissAll(); router.navigate('/'); };
  const item = (testID: string, icon: IconName, label: string, on: boolean, onPress: () => void) => (
    <Pressable testID={testID} role="button" onPress={onPress} style={[styles.item, !on && styles.off]}>
      <Icon name={icon} size={21} color={colors.paper} />
      <T size={13} weight="medium" color={colors.paper} maxFontSizeMultiplier={1}>{label}</T>
    </Pressable>
  );

  return (
    <View style={[styles.bar, { bottom: barBottom }]}>
      {item('bar-boards', 'search', 'Boards', path !== '/you', home)}
      <Pressable testID="bar-rate" role="button" onPress={() => open(boardId ? { step: 'rate', boardId } : { step: 'find' })} style={[styles.item, styles.rate]}>
        <Icon name="starFull" size={21} color={colors.white} />
        <T size={13} weight="medium" color={colors.white} maxFontSizeMultiplier={1}>Rate</T>
      </Pressable>
      {item('bar-you', 'user', 'Your rack', path === '/you', () => router.navigate('/you'))}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute', alignSelf: 'center', flexDirection: 'row', gap: 4, height: BAR, padding: 6, borderRadius: BAR / 2,
    backgroundColor: colors.ink, shadowColor: colors.ink, shadowOffset: { width: 0, height: 8 }, shadowRadius: 12, shadowOpacity: 0.28, elevation: 8,
  },
  item: { minWidth: 84, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  off: { opacity: 0.72 },
  rate: { backgroundColor: colors.red },
});
