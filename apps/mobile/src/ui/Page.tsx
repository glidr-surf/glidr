import type { ReactNode } from 'react';
import { Linking, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Link, usePathname, useRouter, type Href } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSheet } from '../sheet/SheetContext';
import type { Loaded } from '../lib/load';
import { colors, PAD, PAGE, TOUCH, radius, stroke } from '../theme';
import { Button, IconButton, TextButton } from './Button';
import { Logo } from './Logo';
import { Heading, Small, T } from './T';
import { useLayout } from './useLayout';

const TESTFLIGHT = 'https://testflight.apple.com/join/BdtHX6rm';
const isWeb = Platform.OS === 'web';

export function Top({ end }: { end?: ReactNode }) {
  const { wide, top } = useLayout();
  const { open } = useSheet();
  const router = useRouter();
  const path = usePathname();
  const canGoBack = !isWeb && path !== '/' && router.canGoBack();
  const link = (href: Href, label: string, on: boolean) => (
    <Link href={href} style={[styles.link, on && styles.on]}><T weight="medium">{label}</T></Link>
  );

  return (
    <View style={[styles.top, { paddingTop: top, minHeight: (wide ? 72 : 60) + top }]}>
      <StatusBar style="dark" />
      {canGoBack
        ? <IconButton name="back" label="Back" onPress={() => router.back()} edge="Left" />
        : <Link href="/" aria-label="Glidr home"><Logo /></Link>}
      {wide && link('/', 'Boards', path !== '/you')}
      {wide && link('/you', 'Your rack', path === '/you')}
      <View style={{ flex: 1 }} />
      {end}
      {wide && <Button small label="Rate a board" onPress={() => open({ step: 'find' })} />}
    </View>
  );
}

export function UnderClock() {
  const { top } = useLayout();
  return <View style={[styles.underClock, { height: top }]} />;
}

export function Foot() {
  if (!isWeb) return null;
  return (
    <View style={styles.foot}>
      <Small style={{ flexGrow: 1 }}>Community-owned. Open source. Nobody pays to be on here.</Small>
      <TextButton size="small" color={colors.mid} onPress={() => void Linking.openURL(TESTFLIGHT)}>Get the iPhone app</TextButton>
    </View>
  );
}

export function Page({ end, children }: { end?: ReactNode; children: ReactNode }) {
  const { clearBar } = useLayout();
  return (
    <View style={styles.page}>
      <ScrollView contentContainerStyle={[styles.wrap, { paddingBottom: clearBar }]}>
        <Top end={end} />
        {children}
        <Foot />
      </ScrollView>
      <UnderClock />
    </View>
  );
}

export function Trouble({ state, missing }: { state: Exclude<Loaded<unknown>, { status: 'ready' }> | null; missing?: boolean }) {
  if (state?.status === 'loading') return <Page><View style={styles.loading} aria-busy aria-label="Loading" /></Page>;
  return (
    <Page>
      <View style={styles.trouble}>
        <Heading size="title">{missing ? 'That one went over the falls.' : "Couldn't load that."}</Heading>
        {state?.status === 'failed'
          ? <TextButton onPress={state.retry}>Try again</TextButton>
          : <Link href="/" style={{ paddingVertical: 12 }}><T underline>Back to the boards</T></Link>}
      </View>
    </Page>
  );
}

export function Section({ title, end, children }: { title?: string; end?: ReactNode; children: ReactNode }) {
  return (
    <View style={styles.section}>
      {title && <View style={styles.sectionHead}><Heading style={{ flex: 1 }}>{title}</Heading>{end}</View>}
      {children}
    </View>
  );
}

export function Row({ href, children }: { href: Href; children: ReactNode }) {
  return <Link href={href} asChild><Pressable style={styles.row}>{children}</Pressable></Link>;
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: 28 },
  underClock: { position: 'absolute', top: 0, left: 0, right: 0, backgroundColor: colors.paper },
  link: { minHeight: TOUCH, paddingTop: 12, borderBottomWidth: stroke.on, borderBottomColor: 'transparent' },
  on: { borderBottomColor: colors.ink },
  page: { flex: 1, backgroundColor: colors.paper },
  wrap: { width: '100%', maxWidth: PAGE, alignSelf: 'center', paddingHorizontal: PAD, flexGrow: 1 },
  foot: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 28, paddingVertical: 28, marginTop: 'auto' },
  loading: { height: 280, marginTop: 28, borderRadius: radius.well, backgroundColor: colors.well, opacity: 0.6 },
  trouble: { paddingVertical: 28, gap: 8 },
  section: { paddingVertical: 28, borderTopWidth: stroke.rule, borderTopColor: colors.line },
  sectionHead: { flexDirection: 'row', alignItems: 'center', marginBottom: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: 72, borderTopWidth: stroke.rule, borderTopColor: colors.line },
});
