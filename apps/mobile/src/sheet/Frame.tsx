import { useEffect, useRef, type ReactNode } from 'react';
import { Keyboard, ScrollView, StyleSheet, TextInput, View, type TextInputProps } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, fonts, PAD, radius, stroke, TALL, text } from '../theme';
import { IconButton } from '../ui/Button';
import { Icon } from '../ui/Icon';
import { Heading, Small, T } from '../ui/T';
import { useSheet } from './SheetContext';

const LABEL_ROOM = 48;

export function Frame({ title, head, onBack, foot, fixed, children }: {
  title?: string; head?: ReactNode; onBack?: () => void; foot?: ReactNode; fixed?: ReactNode; children: ReactNode;
}) {
  const { close } = useSheet();
  const { bottom } = useSafeAreaInsets();
  const scroll = useRef<ScrollView>(null);
  const content = useRef<View>(null);

  useEffect(() => {
    const shown = Keyboard.addListener('keyboardDidShow', () => {
      if (!content.current) return;
      TextInput.State.currentlyFocusedInput()?.measureLayout(
        content.current,
        (_left, y) => scroll.current?.scrollTo({ y: Math.max(0, y - LABEL_ROOM) }),
        () => undefined,
      );
    });
    return () => shown.remove();
  }, []);

  return (
    <>
      <View style={styles.head}>
        {onBack && <IconButton name="back" label="Back" onPress={onBack} edge="Left" />}
        {head ?? <Heading style={styles.title}>{title}</Heading>}
        {!onBack && <IconButton name="close" label="Close" onPress={close} testID="sheet-close" />}
      </View>
      {fixed && <View style={styles.fixed}>{fixed}</View>}
      <ScrollView ref={scroll} style={styles.scroll} contentContainerStyle={[styles.body, !foot && { paddingBottom: bottom + PAD }]} keyboardShouldPersistTaps="handled">
        <View ref={content} collapsable={false}>{children}</View>
      </ScrollView>
      {foot && <View style={[styles.foot, { paddingBottom: Math.max(PAD, bottom) }]}>{foot}</View>}
    </>
  );
}

export function Ask({ title, first, children }: { title?: string; first?: boolean; children: ReactNode }) {
  return (
    <View style={[styles.ask, first && styles.first]}>
      {title && <Heading>{title}</Heading>}
      {children}
    </View>
  );
}

export function Field({ label, problem, style, ...input }: TextInputProps & { label?: string; problem?: string }) {
  return (
    <View style={{ flex: 1 }}>
      {label && <T weight="medium" style={{ marginBottom: 8 }}>{label}</T>}
      <TextInput
        aria-label={label}
        placeholderTextColor={colors.mid}
        style={[styles.input, style]}
        {...input}
      />
      {problem && <Small color={colors.red} style={{ marginTop: 8 }} role="alert">{problem}</Small>}
    </View>
  );
}

export function SearchField({ value, onChangeText, testID, end, ...input }: TextInputProps & { end?: ReactNode }) {
  return (
    <View style={styles.search}>
      <Icon name="search" />
      <TextInput
        testID={testID}
        value={value}
        onChangeText={onChangeText}
        placeholder="Board or shaper"
        aria-label="Board or shaper"
        placeholderTextColor={colors.mid}
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="search"
        style={styles.searchInput}
        {...input}
      />
      {!!value && <IconButton name="close" size="xs" label="Clear" onPress={() => onChangeText?.('')} edge={end ? undefined : 'Right'} />}
      {end}
    </View>
  );
}

export const writing = {
  marginTop: 12, minHeight: 84, borderRadius: radius.well, backgroundColor: colors.well, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 12,
  fontFamily: fonts.regular, fontSize: text.body, color: colors.ink, textAlignVertical: 'top',
} as const;

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingLeft: PAD, paddingRight: 12, minHeight: 72 },
  title: { flex: 1 },
  fixed: { paddingHorizontal: PAD },
  scroll: { flexGrow: 0, flexShrink: 1 },
  body: { paddingHorizontal: PAD, paddingTop: 4, paddingBottom: PAD },
  foot: { paddingHorizontal: PAD, paddingTop: 12, borderTopWidth: stroke.rule, borderTopColor: colors.line },
  ask: { paddingVertical: 20, borderTopWidth: stroke.rule, borderTopColor: colors.line },
  first: { borderTopWidth: 0, paddingTop: 0 },
  input: { height: TALL, borderRadius: radius.well, backgroundColor: colors.well, paddingHorizontal: 16, fontFamily: fonts.regular, fontSize: text.body, color: colors.ink },
  search: { flexDirection: 'row', alignItems: 'center', gap: 12, height: 56, borderBottomWidth: stroke.on, borderBottomColor: colors.ink },
  searchInput: { flex: 1, height: '100%', fontFamily: fonts.regular, fontSize: text.large, color: colors.ink, outlineWidth: 0 } as object,
});
