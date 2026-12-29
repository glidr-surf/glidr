import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { getBoard, type Board } from '@glidr/data';
import { useAuth } from '../context/AuthContext';
import { knownBoard } from '../lib/catalogue';
import { asDims, describe, feet, parseDims } from '../lib/dims';
import { BLANK, draftFrom, myOpinion, postDraft, type Draft } from '../lib/draft';
import { pickPhoto } from '../lib/pickPhoto';
import { releasePhoto } from '../lib/photoUrls';
import { postingProblem } from '../lib/posting';
import { supabase } from '../lib/supabase';
import { FINS, OWNED, QUIPS, RIDE, ROLES, sentence, WAVE_QUALITIES, WAVE_SIZES } from '../lib/words';
import { colors, radius, stroke, TALL, TOUCH } from '../theme';
import { Button, TextButton } from '../ui/Button';
import { Icon } from '../ui/Icon';
import { PostingNotice } from '../ui/Community';
import { Pic } from '../ui/Pic';
import { Pick, Picks } from '../ui/Picks';
import { TapStars, type Rating } from '../ui/Stars';
import { Small, T } from '../ui/T';
import { Ask, Field, Frame, useDraftInput, writing } from './Frame';
import { PhotoStep } from './PhotoStep';
import { PickFin } from './PickFin';
import { useSheet } from './SheetContext';

type Detail = 'ride' | 'waves' | 'fins' | 'job' | 'size';
type Form =
  | { status: 'loading' }
  | { status: 'missing' }
  | { status: 'open' | 'posting'; problem?: string; board: Board; draft: Draft; isEdit: boolean };

const MAX_TEXT = 500;

function toggle<Value>(list: Value[], value: Value): Value[] {
  return list.includes(value) ? list.filter((one) => one !== value) : [...list, value];
}

export function Rate({ boardId, rating, problem, detail: first }: { boardId: string; rating?: Rating; problem?: string; detail?: Detail }) {
  const { auth, user, enter } = useAuth();
  const { open, close, say, drafts } = useSheet();
  const [form, setForm] = useState<Form>({ status: 'loading' });
  const [detail, setDetail] = useState<Detail | null>(first ?? null);
  const [isPickingFin, setPickingFin] = useState(first === 'fins');
  const [picked, setPicked] = useState<string | null>(null);
  const { input, done } = useDraftInput();
  const draftKey = `${user?.id ?? 'guest'}/${boardId}`;

  const load = async () => {
    setForm({ status: 'loading' });
    try {
      const now = auth.status === 'guest' || auth.status === 'member' ? auth : await enter();
      if (now.status === 'unreachable') throw new Error('unreachable');
      const [board, existing] = await Promise.all([
        knownBoard(boardId) ?? getBoard(supabase, boardId),
        now.status === 'member' ? myOpinion(boardId, now.user.id) : undefined,
      ]);
      if (!board) throw new Error('missing');
      const saved = drafts.get(draftKey) ?? (existing ? draftFrom(existing) : BLANK);
      setForm({ status: 'open', problem, board, isEdit: !!existing, draft: rating ? { ...saved, rating } : saved });
    } catch {
      setForm({ status: 'missing' });
    }
  };
  useEffect(() => { void load(); }, []);

  if (form.status === 'loading') return <Frame title="One sec">{null}</Frame>;
  if (form.status === 'missing') return <Frame title="Couldn't load that board" foot={<Button label="Try again" onPress={load} />}><T>Check your connection.</T></Frame>;

  const { board, draft, isEdit } = form;
  const change = (update: Partial<Draft>) => {
    if (update.photo && draft.photo.kind === 'new') releasePhoto(draft.photo.uri);
    const next = { ...draft, ...update };
    drafts.set(draftKey, next);
    setForm({ ...form, status: 'open', problem: undefined, draft: next });
  };

  const post = async () => {
    if (!user) {
      return open({
        step: 'sign-in',
        why: 'post',
        then: async (member) => {
          const memberKey = `${member.id}/${boardId}`;
          drafts.set(memberKey, draft);
          drafts.delete(draftKey);
          try {
            await postDraft(board, draft, { keepRest: true });
          } catch (error) {
            return open({ step: 'rate', boardId, problem: postingProblem(error) });
          }
          drafts.delete(memberKey);
          open({ step: 'done', boardId });
        },
      });
    }
    setForm({ ...form, status: 'posting' });
    try {
      await postDraft(board, draft);
    } catch (error) {
      return setForm({ ...form, status: 'open', problem: postingProblem(error) });
    }
    drafts.delete(draftKey);
    if (!isEdit) return open({ step: 'done', boardId });
    close();
    say('Changed your mind. Noted.');
  };

  if (picked) {
    return (
      <PhotoStep
        board={board}
        picked={picked}
        onBack={() => setPicked(null)}
        onUse={({ uri, ink }) => { setPicked(null); change({ photo: { kind: 'new', uri, ink } }); }}
      />
    );
  }

  if (isPickingFin) {
    return (
      <PickFin
        title={`Favourite fins in the ${board.name}?`}
        onBack={() => setPickingFin(false)}
        onPick={(favouriteFin) => { setPickingFin(false); change({ favouriteFin }); }}
      />
    );
  }

  const photo = draft.photo.kind === 'saved' ? draft.photo.photo.url : draft.photo.kind === 'new' ? draft.photo.uri : undefined;
  const dims = describe(parseDims(draft.dims));
  const construction = draft.construction?.trim() ?? '';
  const section = (key: Detail, label: string, summary: string, body: ReactNode) => (
    <View style={styles.section}>
      <Pressable testID={`more-${key}`} role="button" aria-expanded={detail === key} onPress={() => setDetail(detail === key ? null : key)} style={styles.more}>
        <T>{label}</T>
        <T color={colors.mid} numberOfLines={1} style={styles.summary}>{summary || (detail === key ? '' : 'Add')}</T>
      </Pressable>
      {detail === key && <View style={{ paddingBottom: 20 }}>{body}</View>}
    </View>
  );

  return (
    <Frame
      head={(
        <>
          <View style={{ width: 40, alignItems: 'center' }}><Pic board={board} photo={photo ?? board.photo?.url} height={52} /></View>
          <View style={{ flex: 1 }}>
            <T weight="strong" numberOfLines={1}>{board.name}</T>
            <Small>{board.shaper}</Small>
          </View>
          {!isEdit && <TextButton size="small" onPress={() => open({ step: 'find' })}>Change</TextButton>}
        </>
      )}
      foot={done ?? (
        <>
          {form.problem && <Small color={colors.red} center role="alert" style={{ marginBottom: 8 }}>{form.problem}</Small>}
          <Button
            testID="post"
            label={form.status === 'posting' ? 'Posting' : isEdit ? 'Save changes' : 'Post it'}
            disabled={!draft.rating || form.status === 'posting'}
            onPress={post}
          />
        </>
      )}
    >
      <Ask first>
        <TapStars rating={draft.rating} size="xl" box={60} onRate={(stars) => change({ rating: stars })} />
        <T color={colors.mid} aria-live="polite">{QUIPS[draft.rating ?? 0]}</T>
        <PostingNotice pending={board.pending} board />
      </Ask>

      <Ask title="Is it yours? (private)">
        <View style={styles.pair}>
          {OWNED.map(({ value, label }) => (
            <Pick key={value} grow testID={`owned-${value}`} label={label} on={(draft.owned ?? 'now') === value} onPress={() => change({ owned: value })} />
          ))}
        </View>
      </Ask>

      {section('size', 'Size & construction', [construction, dims].filter(Boolean).join(' · '), (
        <>
          {board.stockSizes && (
            <Picks
              options={board.stockSizes.map((size) => describe(asDims(size)))}
              picked={[dims]}
              onPick={(size) => change({ dims: size.replaceAll('×', 'x').replace(' · ', ', ') })}
              label={(size) => size.split(' × ')[0]}
            />
          )}
          <Small style={{ marginTop: 16, marginBottom: 8 }}>{board.stockSizes ? 'Custom? Copy it off the stringer' : 'Copy it off the stringer'}</Small>
          <Field {...input} testID="dims" aria-label="Your size" value={draft.dims} onChangeText={(text) => change({ dims: text })} placeholder={`${feet(70)} x 20 1/4 x 2 5/8, 33.8 L`} />
          {dims !== '' && <Small style={{ marginTop: 8 }}>Got it: {dims}</Small>}

          <View style={[styles.favourite, { marginTop: 12 }]}>
            <Small style={{ flex: 1 }}>Construction</Small>
            {!!draft.construction && <TextButton testID="clear-construction" color={colors.mid} onPress={() => change({ construction: '' })}>Clear</TextButton>}
          </View>
          {!!board.constructions?.length && (
            <Picks
              options={board.constructions}
              picked={[construction]}
              label={(name) => name}
              onPick={(name) => change({ construction: construction === name ? '' : name })}
            />
          )}
          <Field
            {...input}
            testID="construction"
            aria-label="Construction"
            value={draft.construction ?? ''}
            onChangeText={(construction) => change({ construction })}
            placeholder="PU, EPS, Lib Tech"
            maxLength={60}
            autoCorrect={false}
            style={{ marginTop: 8 }}
          />
        </>
      ))}

      <Ask title="Would you buy it again?">
        <View style={styles.pair}>
          <Pick grow testID="buy-yes" label="Take my money" on={draft.buyAgain === true} onPress={() => change({ buyAgain: draft.buyAgain === true ? undefined : true })} />
          <Pick grow testID="buy-no" label="Never again" on={draft.buyAgain === false} onPress={() => change({ buyAgain: draft.buyAgain === false ? undefined : false })} />
        </View>
      </Ask>

      <Ask title="Go on then">
        <TextInput
          {...input}
          testID="opinion-text"
          aria-label="Your opinion"
          multiline
          maxLength={MAX_TEXT}
          value={draft.text}
          onChangeText={(text) => change({ text })}
          placeholder="Blame the board. Blame the tide. Blame the bloke who snaked you."
          placeholderTextColor={colors.mid}
          style={writing}
        />
        {board.pending ? <Small>Photos can be added after the listing is approved.</Small> : photo ? (
          <View style={styles.photo}>
            <View style={{ width: 96, alignItems: 'center' }}><Pic board={board} photo={photo} height={96} /></View>
            <T style={{ flex: 1 }}>Your photo</T>
            <TextButton onPress={() => change({ photo: { kind: 'removed' } })}>Remove</TextButton>
          </View>
        ) : (
          <Pressable testID="add-photo" role="button" onPress={async () => setPicked(await pickPhoto())} style={styles.addPhoto}>
            <Icon name="camera" size="s" />
            <T size="small" weight="strong">Add a photo</T>
          </Pressable>
        )}
      </Ask>

      <Ask>
        <T weight="strong" style={{ marginBottom: 4 }}>For the nerds</T>
        {section('ride', 'How it rides', RIDE.filter(({ key }) => draft.ride[key]).map(({ key, name }) => `${name} ${draft.ride[key]}`).join(', '),
          RIDE.map(({ key, name, low, high }) => (
            <View key={key} style={{ marginTop: 12 }}>
              <T>{name}</T>
              <OneToTen
                name={name}
                value={draft.ride[key]}
                onPick={(value) => {
                  const { [key]: before, ...rest } = draft.ride;
                  change({ ride: before === value ? rest : { ...rest, [key]: value } });
                }}
              />
              <View style={styles.ends}><Small>{low}</Small><Small>{high}</Small></View>
            </View>
          )))}
        {section('waves', 'Waves', [...draft.waveSizes, ...draft.waveQualities].map(sentence).join(', '), (
          <>
            <Small>Size</Small>
            <Picks options={WAVE_SIZES} picked={draft.waveSizes} onPick={(size) => change({ waveSizes: toggle(draft.waveSizes, size) })} />
            <Small style={{ marginTop: 16 }}>Quality</Small>
            <Picks options={WAVE_QUALITIES} picked={draft.waveQualities} onPick={(quality) => change({ waveQualities: toggle(draft.waveQualities, quality) })} />
          </>
        ))}
        {section('fins', 'Fins', [...(draft.favouriteFin ? [`${draft.favouriteFin.maker} ${draft.favouriteFin.name}`] : []), ...draft.fins.map(sentence)].join(', '), (
          <>
            <Small>Setup</Small>
            <Picks options={FINS} picked={draft.fins} onPick={(fin) => change({ fins: toggle(draft.fins, fin) })} />
            <Small style={{ marginTop: 16 }}>Your favourites in it</Small>
            <View style={styles.favourite}>
              {draft.favouriteFin && <T weight="strong" style={{ flex: 1 }}>{draft.favouriteFin.maker} {draft.favouriteFin.name}</T>}
              <TextButton testID="pick-favourite-fin" onPress={() => setPickingFin(true)}>{draft.favouriteFin ? 'Change' : 'Pick your fins'}</TextButton>
              {draft.favouriteFin && <TextButton testID="drop-favourite-fin" color={colors.mid} onPress={() => change({ favouriteFin: undefined })}>Remove</TextButton>}
            </View>
          </>
        ))}
        {section('job', 'Its job in your quiver', draft.roles.map(sentence).join(', '),
          <Picks options={ROLES} picked={draft.roles} onPick={(role) => change({ roles: toggle(draft.roles, role) })} />)}
      </Ask>
    </Frame>
  );
}

function OneToTen({ name, value, onPick }: { name: string; value?: number; onPick: (value: number) => void }) {
  return (
    <View style={styles.scale}>
      <View style={styles.line} />
      {Array.from({ length: 10 }, (_, index) => index + 1).map((step) => (
        <Pressable key={step} testID={`${name}-${step}`} role="button" aria-label={`${name} ${step} of 10`} onPress={() => onPick(step)} style={styles.step}>
          <View style={[styles.dot, value === step && styles.dotOn]} />
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  pair: { flexDirection: 'row', gap: 8, marginTop: 8 },
  favourite: { flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: TOUCH },
  photo: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 12 },
  addPhoto: { flexDirection: 'row', alignItems: 'center', gap: 12, alignSelf: 'flex-start', marginTop: 12, minHeight: TOUCH, paddingHorizontal: 16, borderRadius: radius.round, backgroundColor: colors.well },
  section: { borderBottomWidth: stroke.rule, borderBottomColor: colors.line },
  more: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: TALL },
  summary: { flex: 1, textAlign: 'right' },
  ends: { flexDirection: 'row', justifyContent: 'space-between' },
  scale: { flexDirection: 'row', marginVertical: 4 },
  line: { position: 'absolute', left: 0, right: 0, top: TOUCH / 2 - 3, height: 6, borderRadius: radius.round, backgroundColor: colors.line },
  step: { flex: 1, height: TOUCH, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 6, height: 6, borderRadius: radius.round, backgroundColor: colors.faint },
  dotOn: { width: 24, height: 24, borderRadius: radius.round, backgroundColor: colors.red },
});
