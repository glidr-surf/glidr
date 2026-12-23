import { View, Pressable, StyleSheet, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { GText } from '../GText';
import { StepNav } from './StepNav';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/spacing';
import type { StepProps } from './types';
import type { WaveSize, WaveQuality } from '../../types';

export const WAVE_SIZES: WaveSize[] = [
  'ANKLE BITERS',
  'WAIST-CHEST',
  'HEAD HIGH',
  'OVERHEAD',
  'DOUBLE OVERHEAD',
  'THE EDDIE',
];

export const WAVE_QUALITIES: WaveQuality[] = [
  'TUESDAY SLOP',
  'AVERAGE DAY',
  'FUN ONES',
  'PROPER WAVES',
  'GREEN ROOMS',
];

function toggleItem<T>(arr: T[], item: T): T[] {
  return arr.includes(item) ? arr.filter((x) => x !== item) : [...arr, item];
}

export function ConditionsStep({ answers, onUpdate, onNext, onBack, stepLabel }: StepProps) {
  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <StepNav onBack={onBack} label={stepLabel} />

      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <GText variant="displayL">WHAT DID YOU FEED IT?</GText>
          <GText variant="bodyM" color={colors.textMid}>Tick all that apply, no cap.</GText>
        </View>

        <View style={styles.section}>
          <GText variant="label" style={styles.sectionLabel}>WAVE SIZE</GText>
          <View style={styles.chips}>
            {WAVE_SIZES.map((size) => {
              const selected = answers.waveSizes.includes(size);
              return (
                <Pressable
                  key={size}
                  testID={`conditions-wave-${size}`}
                  style={[styles.chip, selected && styles.chipSelected]}
                  onPress={() => onUpdate({ waveSizes: toggleItem(answers.waveSizes, size) })}
                >
                  <GText variant="caption" style={selected ? styles.chipTextSelected : styles.chipText}>
                    {size}
                  </GText>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={styles.section}>
          <GText variant="label" style={styles.sectionLabel}>WAVE QUALITY</GText>
          <View style={styles.chips}>
            {WAVE_QUALITIES.map((quality) => {
              const selected = answers.waveQualities.includes(quality);
              return (
                <Pressable
                  key={quality}
                  testID={`conditions-quality-${quality}`}
                  style={[styles.chip, selected && styles.chipSelected]}
                  onPress={() => onUpdate({ waveQualities: toggleItem(answers.waveQualities, quality) })}
                >
                  <GText variant="caption" style={selected ? styles.chipTextSelected : styles.chipText}>
                    {quality}
                  </GText>
                </Pressable>
              );
            })}
          </View>
        </View>
      </ScrollView>

      <View style={styles.actions}>
        <Pressable testID="rate-next" style={styles.cta} onPress={onNext}>
          <GText variant="displayS" color={colors.white}>NEXT</GText>
        </Pressable>
        <Pressable onPress={onNext} style={styles.skip}>
          <GText variant="label" color={colors.textLight}>SKIP</GText>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  nav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.lg,
    paddingBottom: spacing.lg,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.xl,
  },
  header: {
    gap: spacing.sm,
    marginBottom: spacing['2xl'],
  },
  section: {
    marginBottom: spacing['2xl'],
    gap: spacing.md,
  },
  sectionLabel: {
    marginBottom: spacing.xs,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  chip: {
    backgroundColor: colors.surface,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  chipSelected: {
    backgroundColor: colors.red,
  },
  chipText: {
    color: colors.textMid,
  },
  chipTextSelected: {
    color: colors.white,
  },
  actions: {
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.xl,
    paddingTop: spacing.lg,
    gap: spacing.md,
  },
  cta: {
    backgroundColor: colors.red,
    paddingVertical: spacing.lg,
    alignItems: 'center',
  },
  skip: {
    alignItems: 'center',
    paddingVertical: spacing.sm,
  },
});
