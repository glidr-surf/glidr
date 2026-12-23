import { useEffect, useState } from 'react';
import { View, ScrollView, TextInput, Pressable, StyleSheet, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import { CaretLeft, X, Check } from 'phosphor-react-native';
import { Screen } from '../src/components/Screen';
import { GText } from '../src/components/GText';
import { ShaperAutocomplete } from '../src/components/ShaperAutocomplete';
import { ImageField } from '../src/components/ImageField';
import { DimensionFields, EMPTY_DIMS, type Dims } from '../src/components/DimensionFields';
import { navBack } from '../src/utils/navBack';
import { colors } from '../src/theme/colors';
import { spacing } from '../src/theme/spacing';
import { fonts } from '../src/theme/typography';
import { BOARD_TYPES, boardTypeColors } from '../src/theme/boardTypes';
import { useAuth } from '../src/context/AuthContext';
import { supabase } from '../src/lib/supabase';
import { submitShaper, submitBoard, uploadImage } from '@glidr/data';
import type { BoardType } from '@glidr/data';
import type { PickedImage } from '../src/lib/pickImage';

const TYPE_DESC: Record<string, string> = {
  FISH: 'Twin-fin, small-wave fun',
  LOG: 'Single-fin glide',
  MID: 'The do-it-all mid-length',
  SHORT: 'High-performance shred',
  ALT: 'Weird and wonderful',
  GUN: 'Big-wave charger',
};

interface Details {
  shaper: { name: string; id: string | null };
  model: string;
  dims: Dims;
  photo: PickedImage | null;
}

type Step =
  | { number: 1 | 2; type: BoardType | null }
  | { number: 3; type: BoardType; status: 'ready' | 'sending' | 'failed' };

async function addBoard({ shaper, model, dims, photo }: Details, type: BoardType): Promise<string> {
  const id = await submitBoard(supabase, {
    name: model.trim(),
    shaperId: shaper.id ?? (await submitShaper(supabase, { name: shaper.name.trim() })),
    type,
    length: dims.length ?? undefined,
    width: dims.width ?? undefined,
    thickness: dims.thickness ?? undefined,
    volume: dims.volume ?? undefined,
  });
  if (photo) {
    await uploadImage(supabase, { ownerType: 'board', ownerId: id, file: photo.blob, ext: photo.ext, contentType: photo.contentType });
  }
  return id;
}

export default function AddBoardScreen() {
  const router = useRouter();
  const { requireAuth } = useAuth();
  const [details, setDetails] = useState<Details>({ shaper: { name: '', id: null }, model: '', dims: EMPTY_DIMS, photo: null });
  const [step, setStep] = useState<Step>({ number: 1, type: null });
  const { shaper, model, dims, photo } = details;
  const update = (changes: Partial<Details>) => setDetails((current) => ({ ...current, ...changes }));

  const named = shaper.name.trim().length > 0 && model.trim().length > 0;
  const sending = step.number === 3 && step.status === 'sending';

  useEffect(() => {
    if (step.number !== 3 || step.status !== 'sending') return;
    let here = true;
    addBoard(details, step.type).then(
      (id) => here && router.replace({ pathname: '/board/[id]', params: { id } }),
      () => here && setStep({ ...step, status: 'failed' }),
    );
    return () => { here = false; };
  }, [step]);

  const goBack = () => {
    if (step.number === 1) navBack(router);
    else if (!sending) setStep({ number: step.number === 3 ? 2 : 1, type: step.type });
  };

  return (
    <Screen edges={['top']}>
      <View style={styles.nav}>
        <Pressable onPress={goBack} style={styles.navButton} hitSlop={8} accessibilityRole="button" accessibilityLabel={step.number === 1 ? 'Close' : 'Back'}>
          {step.number === 1 ? <X size={20} color={colors.text} weight="bold" /> : <CaretLeft size={20} color={colors.text} weight="bold" />}
        </Pressable>
        <GText variant="label" color={colors.textMid}>STEP {step.number} OF 3</GText>
        <View style={styles.navSpacer} />
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        {step.number === 1 && (
          <>
            <GText variant="displayL" style={styles.h}>THE BASICS</GText>
            <GText variant="bodyM" color={colors.textMid} style={styles.sub}>Obscure shaper? Local legend? We want it all.</GText>
            <View style={styles.field}>
              <GText variant="label">PHOTO <GText variant="label" color={colors.textLight}>(OPTIONAL)</GText></GText>
              <ImageField testID="add-board-photo" initialUrl={photo?.uri} onPicked={(picked) => update({ photo: picked })} />
            </View>
            <View style={styles.field}>
              <GText variant="label">SHAPER</GText>
              <ShaperAutocomplete
                name={shaper.name}
                onChangeName={(name) => update({ shaper: { name, id: null } })}
                onResolve={(id) => setDetails((current) => ({ ...current, shaper: { ...current.shaper, id } }))}
              />
            </View>
            <View style={styles.field}>
              <GText variant="label">MODEL NAME</GText>
              <TextInput style={styles.input} value={model} onChangeText={(text) => update({ model: text })} placeholder="e.g. Flat Tracker" placeholderTextColor={colors.textLight} autoCapitalize="words" />
            </View>
          </>
        )}

        {step.number === 2 && (
          <>
            <GText variant="displayL" style={styles.h}>WHAT KIND OF BOARD?</GText>
            <View style={styles.typeList}>
              {BOARD_TYPES.map((type) => {
                const selected = step.type === type;
                return (
                  <Pressable key={type} onPress={() => setStep({ number: 2, type })} style={[styles.typeCard, selected && styles.typeCardOn]}>
                    <View style={[styles.typeBar, { backgroundColor: boardTypeColors[type] ?? colors.blue }]} />
                    <View style={styles.typeInfo}>
                      <GText variant="displayS">{type}</GText>
                      <GText variant="caption" color={colors.textMid}>{TYPE_DESC[type] ?? ''}</GText>
                    </View>
                    {selected && <Check size={20} color={colors.text} weight="bold" />}
                  </Pressable>
                );
              })}
            </View>
          </>
        )}

        {step.number === 3 && (
          <>
            <GText variant="displayL" style={styles.h}>DIMENSIONS</GText>
            <GText variant="bodyM" color={colors.textMid} style={styles.sub}>Optional — tap to set, or skip straight to adding.</GText>
            <DimensionFields value={dims} onChange={(changed) => !sending && update({ dims: changed })} />
            {step.status === 'failed' && <GText variant="caption" color={colors.red} style={styles.error}>Couldn't add that board. Try again.</GText>}
          </>
        )}
      </ScrollView>

      <View style={styles.footer}>
        {step.number === 1 && (
          <Pressable style={[styles.cta, !named && styles.ctaDisabled]} onPress={() => setStep({ number: 2, type: step.type })} disabled={!named}>
            <GText variant="label" color={colors.white}>NEXT</GText>
          </Pressable>
        )}
        {step.number === 2 && (
          <Pressable style={[styles.cta, !step.type && styles.ctaDisabled]} onPress={() => step.type && setStep({ number: 3, type: step.type, status: 'ready' })} disabled={!step.type}>
            <GText variant="label" color={colors.white}>NEXT</GText>
          </Pressable>
        )}
        {step.number === 3 && (
          <Pressable style={[styles.cta, sending && styles.ctaDisabled]} onPress={() => requireAuth(() => setStep({ ...step, status: 'sending' }))} disabled={sending}>
            {sending ? <ActivityIndicator color={colors.white} /> : <GText variant="label" color={colors.white}>ADD BOARD</GText>}
          </Pressable>
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  nav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.xl, paddingVertical: spacing.md },
  navButton: { padding: spacing.xs },
  navSpacer: { width: 20 + spacing.xs * 2 },
  content: { padding: spacing.xl, gap: spacing.lg, paddingBottom: spacing['3xl'] },
  h: { marginBottom: -spacing.xs },
  sub: { marginBottom: spacing.sm },
  field: { gap: spacing.sm },
  input: { fontFamily: fonts.bodyMedium, fontSize: 14, color: colors.text, borderWidth: 2, borderColor: colors.border, paddingHorizontal: spacing.md, paddingVertical: spacing.md, letterSpacing: 0.5 },
  typeList: { gap: spacing.sm },
  typeCard: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, borderWidth: 2, borderColor: colors.borderSoft, borderRadius: 6, padding: spacing.md },
  typeCardOn: { borderColor: colors.text, backgroundColor: colors.surfaceCard },
  typeBar: { width: 12, height: 40, borderRadius: 3 },
  typeInfo: { flex: 1, gap: 2 },
  error: { textAlign: 'center', marginTop: spacing.sm },
  footer: { padding: spacing.xl },
  cta: { backgroundColor: colors.red, paddingVertical: spacing.lg, alignItems: 'center' },
  ctaDisabled: { opacity: 0.3 },
});
