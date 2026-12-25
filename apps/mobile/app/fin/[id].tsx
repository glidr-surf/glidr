import { useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { Link, useLocalSearchParams } from 'expo-router';
import { deleteFinOpinion, getFinPage, type Fin, type FinOpinion } from '@glidr/data';
import { refreshScreens, useLoad } from '../../src/lib/load';
import { share } from '../../src/lib/share';
import { supabase } from '../../src/lib/supabase';
import { describeSize } from '../../src/lib/surfer';
import { useTitle } from '../../src/lib/useTitle';
import { plural, sentence } from '../../src/lib/words';
import { useSheet } from '../../src/sheet/SheetContext';
import { colors, stroke } from '../../src/theme';
import { Button, IconButton, TextButton } from '../../src/ui/Button';
import { FinPic } from '../../src/ui/Fins';
import { Page, Section, Trouble } from '../../src/ui/Page';
import { Shelf } from '../../src/ui/Rack';
import { Stars, TapStars } from '../../src/ui/Stars';
import { Display, Heading, Headline, Small, T } from '../../src/ui/T';
import { useLayout } from '../../src/ui/useLayout';

export default function FinPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { open, say } = useSheet();
  const { wide } = useLayout();
  const loaded = useLoad(() => getFinPage(supabase, id), [id]);
  useTitle(loaded.status === 'ready' && loaded.data ? `${loaded.data.fin.maker} ${loaded.data.fin.name}` : undefined);

  if (loaded.status !== 'ready') return <Trouble state={loaded} />;
  if (!loaded.data) return <Trouble state={null} missing />;

  const { fin, opinions, boards } = loaded.data;
  const mine = opinions.find(({ isMine }) => isMine);
  const tell = async () => { if ((await share(`/fin/${id}`, `${fin.maker} ${fin.name}`)) === 'copied') say('Link copied'); };

  return (
    <Page end={<IconButton name="share" label="Share these fins" onPress={tell} />}>
      <View style={[styles.head, wide && styles.headWide]}>
        <FinPic photo={fin.photo} size={wide ? 320 : 240} name={`${fin.maker} ${fin.name}`} />
        <View style={wide && { flex: 1 }}>
          <T weight="medium">{fin.maker}</T>
          <Headline style={{ marginTop: 4 }}>{fin.name}</Headline>
          <Small color={colors.ink} style={{ marginTop: 12 }}>{specs(fin)}</Small>
          {fin.sourceUrl && <TextButton size="small" onPress={() => void Linking.openURL(fin.sourceUrl!)}>{fin.photo ? `Photo: ${fin.maker}` : `See them at ${fin.maker}`}</TextButton>}
        </View>
      </View>

      {opinions.length > 0 ? (
        <View style={styles.score}>
          <Display size="xxl" testID="fin-rating">{fin.rating.toFixed(1)}</Display>
          <View>
            <Stars rating={fin.rating} size="m" />
            <T>{opinions.length === 1 ? 'One opinion so far' : plural(opinions.length, 'opinion')}</T>
          </View>
        </View>
      ) : <Heading size="title" style={{ paddingBottom: 28 }}>Nobody's rated these yet.</Heading>}

      <Section>
        {mine ? (
          <View style={styles.mine}>
            <Heading style={{ flex: 1 }}>You gave them {plural(mine.rating, 'star')}</Heading>
            <Button small look="quiet" label="Edit" onPress={() => open({ step: 'rate-fin', fin })} />
          </View>
        ) : (
          <>
            <Heading>Ridden them? Tap a star.</Heading>
            <TapStars onRate={(rating) => open({ step: 'rate-fin', fin, rating })} />
          </>
        )}
      </Section>

      <Section title="Boards they go in">
        {boards.length > 0 ? <Shelf boards={boards} /> : <T color={colors.mid}>Nobody's paired them up yet. Rate a board and pick these as your favourites in it.</T>}
      </Section>

      {opinions.length > 0 && <Section title="Opinions">{opinions.map((opinion) => <FinOpinionCard key={opinion.id} opinion={opinion} />)}</Section>}
    </Page>
  );
}

function specs({ setups, systems, sizes }: Fin): string {
  return [setups.map(sentence).join(', '), systems.join(', '), sizes.length ? `Sizes ${sizes.join(', ')}` : ''].filter(Boolean).join('\n');
}

function FinOpinionCard({ opinion }: { opinion: FinOpinion }) {
  const { say } = useSheet();
  const [isAsking, setAsking] = useState(false);
  const { isMine, userId, username, rating, text } = opinion;
  const remove = () => deleteFinOpinion(supabase, opinion.id).then(
    () => { refreshScreens(); say('Gone. Like it never happened.'); },
    () => { setAsking(false); say("Couldn't delete that. Try again in a sec."); },
  );

  return (
    <View testID={`fin-opinion-${opinion.id}`} style={styles.card}>
      <View style={styles.mine}>
        <View style={{ flex: 1 }}>
          <Link href={isMine ? '/you' : { pathname: '/surfer/[id]', params: { id: userId } }}><T weight="bold">{username}</T></Link>
          <Small>{describeSize(opinion)}</Small>
        </View>
        <Stars rating={rating} size="s" />
      </View>
      {text && <T style={{ marginTop: 12 }}>{text}</T>}
      {isMine && !isAsking && <TextButton testID="delete-fin-opinion" size="small" color={colors.mid} onPress={() => setAsking(true)}>Delete</TextButton>}
      {isMine && isAsking && (
        <View style={{ flexDirection: 'row', gap: 20 }}>
          <TextButton size="small" onPress={() => setAsking(false)}>Keep it</TextButton>
          <TextButton testID="confirm-delete-fin-opinion" size="small" color={colors.red} onPress={() => void remove()}>Delete it</TextButton>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  head: { gap: 20, paddingTop: 16, paddingBottom: 28 },
  headWide: { flexDirection: 'row', alignItems: 'center', gap: 56 },
  score: { flexDirection: 'row', alignItems: 'center', gap: 20, paddingBottom: 28 },
  mine: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  card: { paddingVertical: 20, borderTopWidth: stroke.rule, borderTopColor: colors.line },
});
