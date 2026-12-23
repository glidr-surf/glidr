import { View, Pressable, StyleSheet, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { GText } from '../GText';
import { StepNav } from './StepNav';
import { DimensionFields } from '../DimensionFields';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/spacing';
import type { StepProps } from './types';

export function DimensionsStep({ answers, onUpdate, onNext, onBack, stepLabel }: StepProps) {
  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <StepNav onBack={onBack} label={stepLabel} />
      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <GText variant="displayL">DIMENSIONS</GText>
          <GText variant="bodyM" color={colors.textMid}>What did you actually ride? Optional — but the nerds love it.</GText>
        </View>
        <DimensionFields value={answers.dims} onChange={(dims) => onUpdate({ dims })} />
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
  safe: { flex: 1, backgroundColor: colors.bg },
  scroll: { flex: 1 },
  scrollContent: { paddingHorizontal: spacing.xl, paddingBottom: spacing.xl },
  header: { gap: spacing.sm, marginBottom: spacing['2xl'] },
  actions: { paddingHorizontal: spacing.xl, paddingBottom: spacing.xl, paddingTop: spacing.lg, gap: spacing.md },
  cta: { backgroundColor: colors.red, paddingVertical: spacing.lg, alignItems: 'center' },
  skip: { alignItems: 'center', paddingVertical: spacing.sm },
});
