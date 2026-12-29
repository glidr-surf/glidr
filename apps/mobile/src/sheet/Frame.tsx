import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Keyboard, ScrollView, StyleSheet, TextInput, View, type TextInputProps } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, fonts, PAD, radius, TALL, text } from '../theme';
import { Button, IconButton } from '../ui/Button';
import { Icon } from '../ui/Icon';
import { Heading, Small, T } from '../ui/T';
import { useSheet } from './SheetContext';

const LABEL_ROOM = 48;

export function useDraftInput() {
  const [typing, setTyping] = useState(false);
  return {
    input: { onFocus: () => setTyping(true), onBlur: () => setTyping(false) },
    done: typing ? <Button key="finish-writing" testID="finish-writing" label="Done" onPress={() => {
      Keyboard.dismiss();
      setTyping(false);
    }} /> : null,
  };
}

export function Frame({ title, head, onBack, foot, fixed, locked = false, children }: {
  title?: string; head?: ReactNode; onBack?: () => void; foot?: ReactNode; fixed?: ReactNode; locked?: boolean; children: ReactNode;
}) {
  const { close, lockDismissal } = useSheet();
  useLayoutEffect(() => {
    if (!locked) return;
    lockDismissal(true);
    return () => lockDismissal(false);
  }, [locked, lockDismissal]);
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
        {onBack && <IconButton name="back" size="s" label="Back" fill={colors.well} onPress={onBack} />}
        {head ?? <Heading style={styles.title}>{title}</Heading>}
        {!onBack && !locked && <IconButton name="close" size="s" label="Close" fill={colors.well} onPress={close} testID="sheet-close" />}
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
      {title && <T weight="strong">{title}</T>}
      {children}
    </View>
  );
}

export function Field({ label, problem, style, ...input }: TextInputProps & { label?: string; problem?: string }) {
  return (
    <View style={{ flex: 1 }}>
      {label && <T size="small" weight="strong" style={{ marginBottom: 8 }}>{label}</T>}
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

export function SearchField({ value, onChangeText, testID, ...input }: TextInputProps) {
  return (
    <View style={styles.search}>
      <Icon name="search" size="s" color={colors.mid} />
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
      {!!value && <IconButton name="close" size="xs" color={colors.mid} label="Clear" onPress={() => onChangeText?.('')} />}
    </View>
  );
}

export const writing = {
  marginTop: 12, minHeight: 84, borderRadius: radius.well, backgroundColor: colors.well, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 12,
  fontFamily: fonts.regular, fontSize: text.body, color: colors.ink, textAlignVertical: 'top',
} as const;

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingTop: 20, paddingBottom: 12, paddingHorizontal: PAD },
  title: { flex: 1 },
  fixed: { paddingHorizontal: PAD, paddingBottom: 8 },
  scroll: { flexGrow: 0, flexShrink: 1 },
  body: { paddingHorizontal: PAD, paddingTop: 4, paddingBottom: PAD },
  foot: { paddingHorizontal: PAD, paddingTop: 12 },
  ask: { paddingVertical: 16 },
  first: { paddingTop: 0 },
  input: { height: TALL, borderRadius: radius.well, backgroundColor: colors.well, paddingHorizontal: 16, fontFamily: fonts.regular, fontSize: text.body, color: colors.ink },
  search: { flexGrow: 1, flexShrink: 1, flexDirection: 'row', alignItems: 'center', gap: 12, height: TALL, paddingHorizontal: 16, borderRadius: radius.round, backgroundColor: colors.well },
  searchInput: { flex: 1, minWidth: 0, height: '100%', fontFamily: fonts.regular, fontSize: text.body, color: colors.ink, outlineWidth: 0 } as object,
});
