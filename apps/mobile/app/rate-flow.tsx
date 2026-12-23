import { useState, useEffect, type ComponentType } from 'react';
import { View, StyleSheet, Alert } from 'react-native';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { getBoard, getOpinions, submitOpinion } from '@glidr/data';
import { supabase } from '../src/lib/supabase';
import { useAuth } from '../src/context/AuthContext';
import { navBack } from '../src/utils/navBack';
import { markDirty, boardKey, PROFILE_KEY } from '../src/lib/refreshBus';
import { colors } from '../src/theme/colors';
import { RatingStep } from '../src/components/rate/RatingStep';
import { VibeCheckStep } from '../src/components/rate/VibeCheckStep';
import { BuyAgainStep } from '../src/components/rate/BuyAgainStep';
import { ConfirmationStep } from '../src/components/rate/ConfirmationStep';
import { RideStep } from '../src/components/rate/RideStep';
import { ConditionsStep } from '../src/components/rate/ConditionsStep';
import { NittyGrittyStep } from '../src/components/rate/NittyGrittyStep';
import { DimensionsStep } from '../src/components/rate/DimensionsStep';
import { FreeTextStep } from '../src/components/rate/FreeTextStep';
import { DEEP_DIVE, draftFrom, opinionFrom } from '../src/components/rate/types';
import type { DeepDiveStep, Question, RateFlow, StepProps } from '../src/components/rate/types';

const DEEP_DIVE_SCREENS: Record<DeepDiveStep, ComponentType<StepProps>> = {
  ride: RideStep,
  conditions: ConditionsStep,
  'nitty-gritty': NittyGrittyStep,
  dimensions: DimensionsStep,
  'free-text': FreeTextStep,
};

export default function RateFlowScreen() {
  const { boardId } = useLocalSearchParams<{ boardId: string }>();
  const { user, isLoading } = useAuth();
  if (user) return <RateBoard key={`${user.id}/${boardId}`} boardId={boardId} userId={user.id} />;
  return isLoading ? null : <Redirect href={{ pathname: '/board/[id]', params: { id: boardId } }} />;
}

function RateBoard({ boardId, userId }: { boardId: string; userId: string }) {
  const router = useRouter();
  const [flow, setFlow] = useState<RateFlow>({ step: 'loading' });

  useEffect(() => {
    let here = true;
    if (flow.step === 'loading') {
      Promise.all([getBoard(supabase, boardId), getOpinions(supabase, { boardId, userId, limit: 1 })]).then(
        ([board, [existing]]) =>
          here && setFlow(board ? { step: 'rating', board, answers: draftFrom(existing ?? { scores: {}, tags: {} }) } : { step: 'failed' }),
        () => here && setFlow({ step: 'failed' }),
      );
    }
    if (flow.step === 'failed') {
      Alert.alert("Couldn't load that board", 'Try again in a sec.');
      navBack(router);
    }
    if (flow.step === 'sending') {
      submitOpinion(supabase, opinionFrom(boardId, flow.answers)).then(
        () => {
          markDirty(boardKey(boardId), PROFILE_KEY);
          if (here) navBack(router);
        },
        () => {
          Alert.alert("Couldn't post that opinion", 'Try again in a sec.');
          setFlow({ ...flow, step: 'confirmation' });
        },
      );
    }
    return () => { here = false; };
  }, [flow]);

  if (flow.step === 'loading' || flow.step === 'failed') return null;

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <View style={styles.container}>
          <QuestionStep flow={flow} go={setFlow} />
        </View>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

function QuestionStep({ flow, go }: { flow: Question; go: (next: Question) => void }) {
  switch (flow.step) {
    case 'rating':
      return (
        <RatingStep
          board={flow.board}
          rating={flow.answers.rating}
          onRate={(rating) => go({ ...flow, answers: { ...flow.answers, rating } })}
          onNext={(rating) => go({ ...flow, step: 'vibe-check', answers: { ...flow.answers, rating } })}
        />
      );
    case 'vibe-check':
      return (
        <VibeCheckStep
          vibeTag={flow.answers.vibeTag}
          onChoose={(vibeTag) => go({ ...flow, step: 'buy-again', answers: { ...flow.answers, vibeTag } })}
          onBack={() => go({ ...flow, step: 'rating' })}
        />
      );
    case 'buy-again':
      return (
        <BuyAgainStep
          board={flow.board}
          rating={flow.answers.rating}
          vibeTag={flow.answers.vibeTag}
          onChoose={(buyAgain) => go({ ...flow, step: 'confirmation', deepDiveDone: false, answers: { ...flow.answers, buyAgain } })}
          onBack={() => go({ ...flow, step: 'vibe-check' })}
        />
      );
    case 'confirmation':
    case 'sending':
      return (
        <ConfirmationStep
          deepDiveDone={flow.deepDiveDone}
          onDeepDive={() => flow.step === 'confirmation' && go({ ...flow, step: DEEP_DIVE[0] })}
          onFinish={() => flow.step === 'confirmation' && go({ ...flow, step: 'sending' })}
        />
      );
    default: {
      const page = DEEP_DIVE.indexOf(flow.step);
      const previous = DEEP_DIVE[page - 1];
      const next = DEEP_DIVE[page + 1];
      const Step = DEEP_DIVE_SCREENS[flow.step];
      return (
        <Step
          answers={flow.answers}
          onUpdate={(updates) => go({ ...flow, answers: { ...flow.answers, ...updates } })}
          onNext={() => go(next ? { ...flow, step: next } : { ...flow, step: 'confirmation', deepDiveDone: true })}
          onBack={() => go(previous ? { ...flow, step: previous } : { ...flow, step: 'confirmation', deepDiveDone: false })}
          stepLabel={`DEEP DIVE · ${page + 1} OF ${DEEP_DIVE.length}`}
        />
      );
    }
  }
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  container: {
    flex: 1,
  },
});
