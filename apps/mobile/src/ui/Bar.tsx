import { Pressable, StyleSheet, View } from 'react-native';
import { usePathname, useRouter } from 'expo-router';
import { useSheet } from '../sheet/SheetContext';
import { BAR, colors, floating, moves, radius } from '../theme';
import { Icon } from './Icon';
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
  const item = (testID: string, icon: 'board' | 'star' | 'user', label: string, on: boolean, onPress: () => void) => (
    <Pressable testID={testID} role="button" aria-current={on ? 'page' : undefined} onPress={onPress} style={({ pressed }) => [styles.item, on && styles.on, pressed && styles.pressed]}>
      <Icon name={on ? `${icon}Full` : icon} size="m" color={on ? colors.brand : colors.mid} />
      <T size="tiny" weight="strong" color={on ? colors.brand : colors.mid} maxFontSizeMultiplier={1}>{label}</T>
    </Pressable>
  );

  return (
    <>
      <View style={[styles.fade, { height: barBottom + BAR + 24, backgroundImage: `linear-gradient(to top, ${colors.paper} ${barBottom + BAR - 8}px, transparent)` } as object]} aria-hidden />
      <View style={[styles.bar, { bottom: barBottom }]}>
        {item('bar-boards', 'board', 'Browse', path !== '/you', home)}
        {item('bar-rate', 'star', 'Rate', false, () => open(boardId ? { step: 'rate', boardId } : { step: 'find' }))}
        {item('bar-you', 'user', 'Quiver', path === '/you', () => router.navigate('/you'))}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  fade: { position: 'absolute', left: 0, right: 0, bottom: 0, pointerEvents: 'none' },
  bar: { position: 'absolute', alignSelf: 'center', flexDirection: 'row', gap: 4, height: BAR, padding: 4, borderRadius: radius.round, backgroundColor: colors.paper, ...floating },
  item: { width: 96, gap: 2, borderRadius: radius.round, alignItems: 'center', justifyContent: 'center', ...moves, transitionProperty: 'background-color, transform' } as object,
  on: { backgroundColor: colors.brandSoft },
  pressed: { transform: [{ scale: 0.96 }] },
});
