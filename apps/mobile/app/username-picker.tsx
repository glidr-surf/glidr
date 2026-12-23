import { useState, useEffect } from 'react';
import { View, TextInput, ScrollView, Pressable, StyleSheet, ActivityIndicator, KeyboardAvoidingView, Platform, Alert } from 'react-native';
import { Image } from 'expo-image';
import { Camera } from 'phosphor-react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GText } from '../src/components/GText';
import { colors } from '../src/theme/colors';
import { spacing } from '../src/theme/spacing';
import { fonts } from '../src/theme/typography';
import { useAuth } from '../src/context/AuthContext';
import { useUnits } from '../src/context/UnitsContext';
import { pickImage, type PickedImage } from '../src/lib/pickImage';
import { supabase } from '../src/lib/supabase';
import { isUsernameAvailable, createProfile, uploadImage } from '@glidr/data';

const SURPRISE = ['SaltyFish_42', 'KookPatrol_7', 'WaxedPoetic', 'BarrelDodger_99', 'FrothGrom', 'SoupSipper', 'ReefRash', 'DawnPatrol_88', 'GromWrangler', 'PointBreakPete'];
const GREEN = '#2A7A4A';

type Callsign =
  | { status: 'empty'; name: '' }
  | { status: 'checking' | 'taken'; name: string }
  | { status: 'free' | 'unverified'; name: string; save: 'ready' | 'saving' | 'failed' };

async function saveProfile({ username, height, weight, photo }: { username: string; height: string; weight: string; photo: PickedImage | null }): Promise<void> {
  const userId = (await supabase.session())?.user.id;
  if (!userId) throw new Error('No session');
  await createProfile(supabase, { id: userId, username, height: height || undefined, weight: weight || undefined });
  if (photo) {
    await uploadImage(supabase, { ownerType: 'profile', ownerId: userId, file: photo.blob, ext: photo.ext, contentType: photo.contentType });
  }
}

export default function UsernamePickerScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { refreshUser } = useAuth();
  const { units, setUnits } = useUnits();
  const [focused, setFocused] = useState(false);
  const [photo, setPhoto] = useState<PickedImage | null>(null);
  const [height, setHeight] = useState('');
  const [weight, setWeight] = useState('');
  const [callsign, setCallsign] = useState<Callsign>({ status: 'empty', name: '' });

  useEffect(() => {
    let current = true;
    const { name } = callsign;
    const check = callsign.status === 'checking' ? setTimeout(() => {
      isUsernameAvailable(supabase, name).then(
        (free) => current && setCallsign(free ? { status: 'free', name, save: 'ready' } : { status: 'taken', name }),
        () => current && setCallsign({ status: 'unverified', name, save: 'ready' }),
      );
    }, 350) : undefined;
    if ('save' in callsign && callsign.save === 'saving') {
      saveProfile({ username: name, height, weight, photo }).then(refreshUser).then(
        () => current && router.back(),
        () => current && setCallsign({ ...callsign, save: 'failed' }),
      );
    }
    return () => { current = false; clearTimeout(check); };
  }, [callsign]);

  const saving = 'save' in callsign && callsign.save === 'saving';
  const canSubmit = 'save' in callsign && !saving;

  const rename = (name: string) => {
    if (!saving) setCallsign(name ? { status: 'checking', name } : { status: 'empty', name: '' });
  };
  const surpriseMe = () => rename(SURPRISE[Math.floor(Math.random() * SURPRISE.length)]);
  const pickPhoto = async () => { const img = await pickImage(); if (img) setPhoto(img); };

  return (
    <KeyboardAvoidingView style={styles.safe} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingTop: insets.top + spacing.xl }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <GText variant="displayL" style={styles.title}>PICK A NAME</GText>
        <GText variant="bodyM" color={colors.textMid} style={styles.subtitle}>Every legend needs a callsign.</GText>

        <Pressable style={styles.avatar} onPress={pickPhoto} accessibilityRole="button" accessibilityLabel="Add a profile photo">
          {photo ? (
            <Image source={{ uri: photo.uri }} style={styles.avatarImg} contentFit="cover" />
          ) : (
            <Camera size={28} color={colors.textMid} weight="bold" />
          )}
        </Pressable>
        <GText variant="caption" color={colors.textMid} style={styles.avatarHint}>{photo ? 'CHANGE PHOTO' : 'ADD A PHOTO'}</GText>

        <View style={[styles.inputRow, focused && styles.inputRowFocused]}>
          <TextInput
            style={styles.input}
            value={callsign.name}
            onChangeText={rename}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            placeholder="your callsign"
            placeholderTextColor={colors.textLight}
            autoCapitalize="none"
            autoCorrect={false}
          />
          {callsign.status === 'checking' && <ActivityIndicator size="small" color={colors.textLight} />}
          {(callsign.status === 'taken' || callsign.status === 'free') && (
            <GText variant="label" color={callsign.status === 'taken' ? colors.red : GREEN}>
              {callsign.status === 'taken' ? 'TAKEN' : 'FREE'}
            </GText>
          )}
        </View>
        <Pressable onPress={surpriseMe} style={styles.surprise} hitSlop={8}>
          <GText variant="label" color={colors.red}>SURPRISE ME →</GText>
        </Pressable>

        <GText variant="label" style={styles.sectionLabel}>YOUR SIZE <GText variant="label" color={colors.textLight}>(OPTIONAL)</GText></GText>
        <GText variant="caption" color={colors.textMid} style={styles.sizeWhy}>Helps us recommend the right board volume.</GText>

        <Pressable
          style={styles.unitsRow}
          onPress={() => Alert.alert('Units', 'Body measurements', [
            { text: 'Imperial (ft/in, lbs)', onPress: () => setUnits('imperial') },
            { text: 'Metric (cm, kg)', onPress: () => setUnits('metric') },
            { text: 'Cancel', style: 'cancel' },
          ])}
        >
          <GText variant="bodyM">Units</GText>
          <GText variant="bodyM">{units === 'imperial' ? 'Imperial' : 'Metric'} ▾</GText>
        </Pressable>

        <View style={styles.field}>
          <GText variant="label" style={styles.fieldLabel}>HEIGHT</GText>
          <TextInput style={styles.fieldInput} value={height} onChangeText={setHeight} placeholder={units === 'imperial' ? `e.g. 5'10"` : 'e.g. 178 cm'} placeholderTextColor={colors.textLight} />
        </View>
        <View style={styles.field}>
          <GText variant="label" style={styles.fieldLabel}>WEIGHT</GText>
          <TextInput style={styles.fieldInput} value={weight} onChangeText={setWeight} placeholder={units === 'imperial' ? 'e.g. 165 lbs' : 'e.g. 75 kg'} placeholderTextColor={colors.textLight} />
        </View>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.md }]}>
        {'save' in callsign && callsign.save === 'failed' && <GText variant="caption" color={colors.red} style={styles.errorText}>Could not save that. The name may have just been taken — try another.</GText>}
        <Pressable onPress={() => canSubmit && setCallsign({ ...callsign, save: 'saving' })} style={[styles.cta, !canSubmit && styles.ctaDisabled]}>
          {saving ? <ActivityIndicator color={colors.white} /> : <GText variant="displayS" color={colors.white}>LET'S GO</GText>}
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.xl, paddingBottom: spacing['2xl'] },
  title: { textAlign: 'center', marginBottom: spacing.sm },
  subtitle: { textAlign: 'center', marginBottom: spacing.lg },
  avatar: { width: 88, height: 88, borderRadius: 44, borderWidth: 2, borderColor: colors.borderSoft, borderStyle: 'dashed', alignSelf: 'center', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  avatarImg: { width: 88, height: 88 },
  avatarHint: { textAlign: 'center', marginTop: spacing.xs, marginBottom: spacing.lg },
  inputRow: { flexDirection: 'row', alignItems: 'center', borderWidth: 2, borderColor: colors.border, paddingHorizontal: spacing.md, gap: spacing.sm },
  inputRowFocused: { borderColor: colors.red },
  input: { flex: 1, fontFamily: fonts.bodyMedium, fontSize: 16, color: colors.text, paddingVertical: spacing.md },
  surprise: { alignSelf: 'flex-end', paddingVertical: spacing.sm, marginBottom: spacing.xl },
  sectionLabel: { marginBottom: spacing.xs },
  sizeWhy: { marginBottom: spacing.md },
  unitsRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: spacing.sm, marginBottom: spacing.md },
  field: { marginBottom: spacing.md },
  fieldLabel: { marginBottom: spacing.xs },
  fieldInput: { fontFamily: fonts.bodyMedium, fontSize: 14, color: colors.text, borderWidth: 1, borderColor: colors.border, paddingHorizontal: spacing.md, paddingVertical: spacing.md },
  footer: { padding: spacing.xl, paddingTop: spacing.md },
  errorText: { marginBottom: spacing.sm, textAlign: 'center' },
  cta: { backgroundColor: colors.red, paddingVertical: spacing.lg, alignItems: 'center' },
  ctaDisabled: { opacity: 0.3 },
});
