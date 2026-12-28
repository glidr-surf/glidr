import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Link, useLocalSearchParams } from 'expo-router';
import { deleteFinOpinion, type Fin, type FinOpinion } from '@glidr/data';
import { useAuth } from '../../src/context/AuthContext';
import { refreshEverything, useCatalogue } from '../../src/lib/catalogue';
import { useLoad } from '../../src/lib/load';
import { finPage } from '../../src/lib/pages';
import { share } from '../../src/lib/share';
import { supabase } from '../../src/lib/supabase';
import { describeSize } from '../../src/lib/surfer';
import { useTitle } from '../../src/lib/useTitle';
import { plural, sentence } from '../../src/lib/words';
import { useSheet } from '../../src/sheet/SheetContext';
import { SafetyControls } from '../../src/sheet/Safety';
import { PENDING } from '../../src/ui/Community';
import { colors, radius, stroke } from '../../src/theme';
import { IconButton, TextButton } from '../../src/ui/Button';
import { FinPic } from '../../src/ui/Fins';
import { ProductCredit } from '../../src/ui/ProductCredit';
import { Card, Page, Rest, Section, Trouble } from '../../src/ui/Page';
import { Icon } from '../../src/ui/Icon';
import { Rail } from '../../src/ui/Tiles';
import { Stars, TapStars } from '../../src/ui/Stars';
import { Display, Heading, Headline, Small, T } from '../../src/ui/T';
import { useLayout } from '../../src/ui/useLayout';

export default function FinPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const { open, say } = useSheet();
  const { wide } = useLayout();
  const loaded = useLoad(finPage(id, user?.id));
  const known = useCatalogue()?.fins.find((one) => one.id === id);
  const page = loaded.status === 'ready' ? loaded.data : known && { fin: known, opinions: [], boards: [] };
  useTitle(page ? `${page.fin.maker} ${page.fin.name}` : undefined);

  if (page === undefined && loaded.status !== 'ready') return <Trouble state={loaded} />;
  if (!page) return <Trouble state={null} missing />;

  const { fin, opinions, boards } = page;
  const mine = opinions.find(({ isMine }) => isMine);
  const tell = async () => { if ((await share(`/fin/${id}`, `${fin.maker} ${fin.name}`)) === 'copied') say('Link copied'); };

  return (
    <Page end={!fin.pending && <IconButton name="share" label="Share these fins" fill={colors.well} onPress={tell} />}>
      <View style={[styles.head, wide && styles.headWide]}>
        <View style={[styles.stage, wide && { width: 480 }]}><FinPic photo={fin.photo} size={wide ? 320 : 240} name={`${fin.maker} ${fin.name}`} /></View>
        <View style={wide && { flex: 1 }}>
          <T weight="strong" color={colors.mid}>{fin.maker}</T>
          <Headline>{fin.name}</Headline>
          <Small style={{ marginTop: 8 }}>{specs(fin)}</Small>
          <ProductCredit maker={fin.maker} name={fin.name} source={fin.sourceUrl} pictured={!!fin.photo} />
        </View>
      </View>

      <Card>
        {fin.pending && <Small>{PENDING}</Small>}
        {fin.opinionCount === 0 ? <Heading>No ratings yet</Heading> : (
          <View style={styles.score}>
            <Display size="l" testID="fin-rating">{fin.rating.toFixed(1)}</Display>
            <Icon name="starFull" size="m" />
            <T weight="strong" style={{ flex: 1, textAlign: 'right' }}>{plural(fin.opinionCount, 'opinion')}</T>
          </View>
        )}
        {(loaded.status === 'ready' || !user) && <View style={styles.ask}>
          {mine ? (
            <View style={styles.mine}>
              <T weight="strong" style={{ flex: 1 }}>You gave them {plural(mine.rating, 'star')}</T>
              <TextButton onPress={() => open({ step: 'rate-fin', fin })}>Edit</TextButton>
            </View>
          ) : (
            <>
              <T weight="strong">Ridden them? Tap a star.</T>
              <TapStars onRate={(rating) => open({ step: 'rate-fin', fin, rating })} />
            </>
          )}
        </View>}
      </Card>
      {loaded.status !== 'ready' && <Rest state={loaded} />}
      {loaded.status === 'ready' && <>

      <Section title="Boards they go in">
        {boards.length > 0 ? <Rail boards={boards} /> : <T color={colors.mid}>None yet. Rate a board and pick these as your favourites in it.</T>}
      </Section>

      {opinions.length > 0 && <Section title="Opinions"><View style={{ gap: 12 }}>{opinions.map((opinion) => <FinOpinionCard key={opinion.id} opinion={opinion} />)}</View></Section>}
      </>}
    </Page>
  );
}

function specs({ setups, systems, sizes }: Fin): string {
  return [setups.map(sentence).join(', '), systems.join(', '), sizes.length ? `Sizes ${sizes.join(', ')}` : ''].filter(Boolean).join(' · ');
}

function FinOpinionCard({ opinion }: { opinion: FinOpinion }) {
  const { say } = useSheet();
  const [isAsking, setAsking] = useState(false);
  const { isMine, userId, username, rating, text } = opinion;
  const remove = () => deleteFinOpinion(supabase, opinion.id).then(
    () => { refreshEverything(); say('Gone. Like it never happened.'); },
    () => { setAsking(false); say("Couldn't delete that. Try again in a sec."); },
  );

  return (
    <View testID={`fin-opinion-${opinion.id}`} style={styles.card}>
      <View style={styles.mine}>
        <View style={{ flex: 1 }}>
          <Link href={isMine ? '/you' : { pathname: '/surfer/[id]', params: { id: userId } }}><T weight="strong">{username}</T></Link>
          <Small>{describeSize(opinion)}</Small>
        </View>
        <Stars rating={rating} size="xs" />
      </View>
      {text && <T>{text}</T>}
      {!isMine && <SafetyControls target={{ kind: 'fin', id: opinion.id, userId, username }} />}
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
  head: { gap: 20, paddingTop: 8, paddingBottom: 24 },
  headWide: { flexDirection: 'row', alignItems: 'center', gap: 48 },
  stage: { alignItems: 'center', justifyContent: 'center', paddingVertical: 32, borderRadius: radius.poster, backgroundColor: colors.well },
  score: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  ask: { paddingTop: 16, marginTop: 16, borderTopWidth: stroke.rule, borderTopColor: colors.line },
  mine: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  card: { padding: 20, gap: 8, borderRadius: radius.card, backgroundColor: colors.well },
});
