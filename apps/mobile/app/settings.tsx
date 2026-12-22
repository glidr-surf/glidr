import { useState } from 'react';
import { View, ScrollView, Pressable, StyleSheet, Alert } from 'react-native';
import { useRouter } from 'expo-router';
import { CaretLeft } from 'phosphor-react-native';
import { deleteAccount } from '@glidr/data';
import { GText } from '../src/components/GText';
import { Screen } from '../src/components/Screen';
import { CardGroup } from '../src/components/CardGroup';
import { navBack } from '../src/utils/navBack';
import { supabase } from '../src/lib/supabase';
import { colors } from '../src/theme/colors';
import { spacing } from '../src/theme/spacing';
import { useAuth } from '../src/context/AuthContext';
import { useUnits } from '../src/context/UnitsContext';

export default function SettingsScreen() {
  const router = useRouter();
  const { isAuthenticated, signOut, showAuthModal, user } = useAuth();
  const { units, setUnits } = useUnits();
  const [deleting, setDeleting] = useState(false);

  const confirmDeleteAccount = () => {
    if (!user) return;
    Alert.alert('Delete Account', 'Your profile, opinions and votes go for good. No undo.', [
      { text: 'KEEP IT', style: 'cancel' },
      {
        text: 'DELETE',
        style: 'destructive',
        onPress: async () => {
          setDeleting(true);
          try {
            await deleteAccount(supabase, user.id);
            await signOut();
            router.replace('/');
          } catch {
            setDeleting(false);
            Alert.alert("Couldn't delete your account", 'Try again in a sec.');
          }
        },
      },
    ]);
  };

  return (
    <Screen edges={['top']}>
      <View style={styles.nav}>
        <Pressable onPress={() => navBack(router)} style={styles.navButton} hitSlop={8} accessibilityRole="button" accessibilityLabel="Go back">
          <CaretLeft size={20} color={colors.text} weight="bold" />
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <GText variant="displayL" style={styles.title}>SETTINGS</GText>

        {/* Profile */}
        <View style={styles.section}>
          <GText variant="label" style={styles.sectionLabel}>PROFILE</GText>
          {isAuthenticated ? (
            <CardGroup>
              <View style={styles.cardField}>
                <GText variant="caption" color={colors.textMid}>USERNAME</GText>
                <GText variant="bodyM">{user?.username ?? '—'}</GText>
              </View>
              <View style={styles.cardField}>
                <GText variant="caption" color={colors.textMid}>HEIGHT</GText>
                <GText variant="bodyM">{user?.height ?? '—'}</GText>
              </View>
              <View style={styles.cardField}>
                <GText variant="caption" color={colors.textMid}>WEIGHT</GText>
                <GText variant="bodyM">{user?.weight ?? '—'}</GText>
              </View>
            </CardGroup>
          ) : (
            <Pressable style={styles.button} onPress={showAuthModal}>
              <GText variant="label">SIGN IN</GText>
            </Pressable>
          )}
        </View>

        {/* Units */}
        <View style={styles.section}>
          <GText variant="label" style={styles.sectionLabel}>UNITS</GText>
          <CardGroup>
            <Pressable
              style={styles.unitsRow}
              onPress={() => Alert.alert('Units', 'Body measurements', [
                { text: 'Imperial (ft/in, lbs)', onPress: () => setUnits('imperial') },
                { text: 'Metric (cm, kg)', onPress: () => setUnits('metric') },
                { text: 'Cancel', style: 'cancel' },
              ])}
            >
              <View>
                <GText variant="bodyM">Units</GText>
                <GText variant="caption" color={colors.textMid}>Body measurements</GText>
              </View>
              <GText variant="bodyM">{units === 'imperial' ? 'Imperial' : 'Metric'} ▾</GText>
            </Pressable>
          </CardGroup>
        </View>

        {/* Account — only when signed in */}
        {isAuthenticated && (
          <View style={styles.section}>
            <GText variant="label" style={styles.sectionLabel}>ACCOUNT</GText>
            <CardGroup>
              <View style={styles.cardField}>
                <GText variant="caption" color={colors.textMid}>SIGNED IN VIA</GText>
                <GText variant="bodyM">Email</GText>
              </View>
              <Pressable style={styles.cardAction} onPress={signOut}>
                <GText variant="label">SIGN OUT</GText>
              </Pressable>
              <Pressable style={styles.cardAction} onPress={confirmDeleteAccount} disabled={deleting}>
                <GText variant="label" color={colors.red}>{deleting ? 'DELETING...' : 'DELETE ACCOUNT'}</GText>
              </Pressable>
            </CardGroup>
            <GText variant="bodyM" color={colors.textLight} style={styles.accountNote}>
              This removes all your opinions. The boards won't miss you either.
            </GText>
          </View>
        )}

        {/* Version */}
        <View style={styles.footer}>
          <GText variant="caption">GLIDR V0.1.0 — STILL IN BETA. LIKE YOUR SURFING.</GText>
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  nav: {
    padding: spacing.xl,
    paddingBottom: 0,
  },
  navButton: {
    padding: spacing.xs,
  },
  content: {
    paddingBottom: spacing['3xl'],
  },
  title: {
    padding: spacing.xl,
    paddingBottom: spacing.md,
  },
  section: {
    paddingTop: 0,
    gap: spacing.md,
    marginBottom: spacing.md,
  },
  sectionLabel: {
    paddingHorizontal: spacing.xl,
  },
  cardField: {
    gap: 4,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  cardAction: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    alignItems: 'center',
  },
  unitsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  button: {
    borderWidth: 2,
    borderColor: colors.border,
    paddingVertical: spacing.md,
    alignItems: 'center',
    marginHorizontal: spacing.xl,
  },
  accountNote: {
    paddingHorizontal: spacing.xl,
    marginTop: spacing.sm,
  },
  footer: {
    padding: spacing.xl,
    alignItems: 'center',
  },
});
