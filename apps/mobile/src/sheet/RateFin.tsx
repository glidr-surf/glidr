import { useEffect, useState } from 'react';
import { TextInput } from 'react-native';
import { addFin, rateFin, type Surfer } from '@glidr/data';
import { useAuth } from '../context/AuthContext';
import { refreshEverything } from '../lib/catalogue';
import { ask } from '../lib/load';
import { finPage } from '../lib/pages';
import { postingProblem } from '../lib/posting';
import { supabase } from '../lib/supabase';
import { FIN_QUIPS } from '../lib/words';
import { colors } from '../theme';
import { Button } from '../ui/Button';
import { PostingNotice } from '../ui/Community';
import { TapStars, type Rating } from '../ui/Stars';
import { Small, T } from '../ui/T';
import { Ask, Frame, useDraftInput, writing } from './Frame';
import type { FinChoice } from './PickFin';
import { useSheet } from './SheetContext';

type Form = { rating?: Rating; text: string; status: 'loading' | 'open' | 'posting'; problem?: string; pending?: boolean; isEdit: boolean };

const MAX_TEXT = 500;

export function RateFin({ fin, rating, text = '', problem }: { fin: FinChoice; rating?: Rating; text?: string; problem?: string }) {
  const { user } = useAuth();
  const { open, close, say } = useSheet();
  const { input, done } = useDraftInput();
  const [form, setForm] = useState<Form>({ rating, text, problem, pending: !fin.id || fin.pending, status: user && fin.id ? 'loading' : 'open', isEdit: false });

  useEffect(() => {
    if (!user || !fin.id) return;
    ask(finPage(fin.id, user.id), { within: 60_000 }).then((page) => {
      const mine = page?.opinions.find(({ userId }) => userId === user.id);
      setForm({ rating: rating ?? (mine?.rating as Rating | undefined), text: text || (mine?.text ?? ''), problem, pending: page?.fin.pending, status: 'open', isEdit: Boolean(mine) });
    }, close);
  }, []);

  const save = async (surfer: Surfer, keepText: boolean) => {
    const finId = fin.id ?? await addFin(supabase, fin);
    await rateFin(supabase, surfer.id, { finId, rating: form.rating!, text: form.text.trim() || undefined, keepText });
    refreshEverything();
    close();
    say('Noted.');
  };

  const post = async () => {
    if (!user) {
      return open({
        step: 'sign-in',
        why: 'post',
        then: (member) => save(member, true).catch((error) => open({ step: 'rate-fin', fin, rating: form.rating, text: form.text, problem: postingProblem(error) })),
      });
    }
    setForm({ ...form, status: 'posting' });
    await save(user, false).catch((error) => setForm({ ...form, status: 'open', problem: postingProblem(error) }));
  };

  if (form.status === 'loading') return <Frame title={`${fin.maker} ${fin.name}`}>{null}</Frame>;

  return (
    <Frame
      title={`${fin.maker} ${fin.name}`}
      foot={done ?? (
        <>
          {form.problem && <Small color={colors.red} center role="alert" style={{ marginBottom: 8 }}>{form.problem}</Small>}
          <Button
            testID="post-fin"
            label={form.status === 'posting' ? 'Posting' : form.isEdit ? 'Save changes' : 'Post it'}
            disabled={!form.rating || form.status === 'posting'}
            onPress={post}
          />
        </>
      )}
    >
      <Ask first>
        <TapStars testID="fin-star" rating={form.rating} size="xl" box={60} onRate={(stars) => setForm({ ...form, rating: stars })} />
        <T color={colors.mid} aria-live="polite">{FIN_QUIPS[form.rating ?? 0]}</T>
        <PostingNotice pending={form.pending} />
      </Ask>
      <Ask title="Go on then">
        <TextInput
          {...input}
          testID="fin-text"
          aria-label="Your opinion"
          multiline
          maxLength={MAX_TEXT}
          value={form.text}
          onChangeText={(words) => setForm((now) => ({ ...now, text: words }))}
          placeholder="Hold, drive, or just a nice colour?"
          placeholderTextColor={colors.mid}
          style={writing}
        />
      </Ask>
    </Frame>
  );
}
