import { Pressable, StyleSheet, View } from 'react-native';
import { usePathname, useRouter } from 'expo-router';
import { useSheet } from '../sheet/SheetContext';
import { BAR, colors, radius, stroke, TALL } from '../theme';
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
    <Pressable testID={testID} role="button" aria-current={on ? 'page' : undefined} onPress={onPress} style={[styles.item, on && styles.on]}>
      <Icon name={on ? `${icon}Full` : icon} size="m" color={colors.ink} />
      <T size="tiny" weight="medium" color={colors.ink} maxFontSizeMultiplier={1}>{label}</T>
    </Pressable>
  );

  return (
    <View style={[styles.bar, { bottom: barBottom }]}>
      {item('bar-boards', 'board', 'Boards', path !== '/you', home)}
      {item('bar-rate', 'star', 'Rate', false, () => open(boardId ? { step: 'rate', boardId } : { step: 'find' }))}
      {item('bar-you', 'user', 'Your rack', path === '/you', () => router.navigate('/you'))}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute', alignSelf: 'center', flexDirection: 'row', gap: 4, height: BAR, padding: 4, alignItems: 'center', borderRadius: BAR / 2,
    backgroundColor: colors.blank, borderWidth: stroke.rule, borderColor: colors.line, shadowColor: colors.ink, shadowOffset: { width: 0, height: 8 }, shadowRadius: 12, shadowOpacity: 0.16, elevation: 8,
  },
  item: { width: 96, height: TALL, borderRadius: radius.round, alignItems: 'center', justifyContent: 'center' },
  on: { backgroundColor: colors.well },
});
