import type { ReactNode } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Link, usePathname, useRouter, type Href } from 'expo-router';
import { useSheet } from '../sheet/SheetContext';
import type { Loaded } from '../lib/load';
import { colors, moves, PAD, PAGE, radius, stroke, TOUCH } from '../theme';
import { Button, IconButton, TextButton } from './Button';
import { Icon } from './Icon';
import { PolicyLinks } from './Community';
import { Logo } from './Logo';
import { Heading, Small, T } from './T';
import { useLayout } from './useLayout';

const TESTFLIGHT = 'https://testflight.apple.com/join/BdtHX6rm';
const SOURCE = 'https://github.com/glidr-surf/glidr';
const PLACES = [{ href: '/', label: 'Boards' }, { href: '/fins', label: 'Fins' }, { href: '/shapers', label: 'Shapers' }] as const;

export function Top({ end }: { end?: ReactNode }) {
  const { wide, top } = useLayout();
  const { open } = useSheet();
  const router = useRouter();
  const path = usePathname();
  const isPlace = PLACES.some(({ href }) => href === path);
  const link = (href: Href, label: string, on: boolean) => (
    <Link key={label} href={href} asChild>
      <Pressable testID={`go-${label}`} aria-current={on ? 'page' : undefined} style={{ ...styles.link, ...(on && styles.on) }}>
        <T size="small" weight="strong" color={on ? colors.brand : colors.mid}>{label}</T>
      </Pressable>
    </Link>
  );

  return (
    <View style={[styles.top, { paddingTop: top, minHeight: (wide ? 80 : 64) + top }]}>
      {!wide && !isPlace && path !== '/you'
        ? <IconButton name="back" label="Back" fill={colors.well} onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
        : <Link href="/" aria-label="Glidr home"><Logo /></Link>}
      {(wide || isPlace) && <View style={[styles.places, !wide && { marginLeft: 'auto' }]}>
        {PLACES.map(({ href, label }) => link(href, label, href === path))}
        {wide && link('/you', 'Your quiver', path === '/you')}
      </View>}
      {(wide || !isPlace) && <View style={{ flex: 1 }} />}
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
  return (
    <View style={styles.foot}>
      <Small style={{ flexGrow: 1 }}>
        Community-owned. <Small testID="source" role="link" weight="strong" color={colors.ink} onPress={() => void Linking.openURL(SOURCE)}>Open source</Small>. Nobody pays to be on here.
      </Small>
      <TextButton onPress={() => void Linking.openURL(TESTFLIGHT)}>Get the iPhone app</TextButton>
      <PolicyLinks />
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
        <Heading>{missing ? 'That one went over the falls.' : "Couldn't load that."}</Heading>
        {state?.status === 'failed'
          ? <TextButton size="body" onPress={state.retry}>Try again</TextButton>
          : <Link href="/" style={{ paddingVertical: 12 }}><T weight="strong">Back to the boards</T></Link>}
      </View>
    </Page>
  );
}

export function Rest({ state }: { state: Exclude<Loaded<unknown>, { status: 'ready' }> }) {
  if (state.status === 'loading') return <View style={{ height: 280 }} aria-busy aria-label="Loading" />;
  return (
    <View style={styles.trouble}>
      <T weight="strong">Couldn't load the rest.</T>
      <TextButton onPress={state.retry}>Try again</TextButton>
    </View>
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

export function Card({ children }: { children: ReactNode }) {
  return <View style={styles.card}>{children}</View>;
}

export function Row({ href, onPress, testID, children, end }: { href?: Href; onPress?: () => void; testID?: string; children: ReactNode; end?: ReactNode }) {
  const row = (
    <Pressable testID={testID} role={onPress ? 'button' : undefined} onPress={onPress} style={styles.row}>
      {children}
      {end}
      {(href || onPress) && !end && <Icon name="forward" size="xs" color={colors.faint} />}
    </Pressable>
  );
  return href ? <Link href={href} asChild>{row}</Link> : row;
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  places: { flexDirection: 'row' },
  underClock: { position: 'absolute', top: 0, left: 0, right: 0, backgroundColor: colors.paper },
  link: { minHeight: TOUCH, paddingHorizontal: 16, justifyContent: 'center', borderRadius: radius.round, ...moves, transitionProperty: 'background-color' } as object,
  on: { backgroundColor: colors.brandSoft },
  page: { flex: 1, backgroundColor: colors.paper },
  wrap: { width: '100%', maxWidth: PAGE, alignSelf: 'center', paddingHorizontal: PAD, flexGrow: 1 },
  foot: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 24, paddingVertical: 32, marginTop: 'auto' },
  loading: { height: 280, marginTop: 24, borderRadius: radius.card, backgroundColor: colors.well },
  trouble: { paddingVertical: 32, gap: 4 },
  section: { paddingTop: 24, paddingBottom: 24 },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: TOUCH, marginBottom: 8 },
  card: { borderRadius: radius.card, backgroundColor: colors.well, padding: 20 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: 72, paddingVertical: 12, borderBottomWidth: stroke.rule, borderBottomColor: colors.line },
});
