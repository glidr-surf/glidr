import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { getShapers, submitBoard, submitShaper, type BoardType, type Shaper } from '@glidr/data';
import { useAuth } from '../context/AuthContext';
import { refreshScreens } from '../lib/load';
import { supabase } from '../lib/supabase';
import { BOARD_TYPES } from '../lib/words';
import { colors } from '../theme';
import { Button } from '../ui/Button';
import { Pic } from '../ui/Pic';
import { Picks } from '../ui/Picks';
import { Small } from '../ui/T';
import { Ask, Field, Frame } from './Frame';
import { useSheet } from './SheetContext';

const SUGGESTIONS = 3;

export function AddBoard({ name: typed }: { name: string }) {
  const { user } = useAuth();
  const { open } = useSheet();
  const [name, setName] = useState(typed);
  const [maker, setMaker] = useState('');
  const [type, setType] = useState<BoardType | null>(null);
  const [shapers, setShapers] = useState<Shaper[]>([]);
  const [status, setStatus] = useState<'ready' | 'saving' | 'failed'>('ready');

  useEffect(() => { getShapers(supabase).then(setShapers, () => undefined); }, []);

  const wanted = maker.trim().toLowerCase();
  const known = shapers.find((shaper) => shaper.name.toLowerCase() === wanted);
  const suggestions = wanted && !known ? shapers.filter((shaper) => shaper.name.toLowerCase().includes(wanted)).slice(0, SUGGESTIONS) : [];

  const add = async () => {
    const shaperId = known?.id ?? (await submitShaper(supabase, { name: maker.trim() }));
    const boardId = await submitBoard(supabase, { name: name.trim(), shaperId, type: type! });
    refreshScreens();
    open({ step: 'rate', boardId });
  };
  const submit = async () => {
    if (!user) return open({ step: 'sign-in', why: 'return', then: add });
    setStatus('saving');
    await add().catch(() => setStatus('failed'));
  };

  return (
    <Frame
      title="New board"
      foot={(
        <>
          {status === 'failed' && <Small color={colors.red} center role="alert" style={{ marginBottom: 8 }}>That didn't go through. Have another go.</Small>}
          <Button testID="add-it" label={status === 'saving' ? 'Adding' : 'Add it and rate it'} disabled={!name.trim() || !maker.trim() || !type || status === 'saving'} onPress={submit} />
        </>
      )}
    >
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 24, minHeight: 168 }}>
        <View style={{ flex: 1, gap: 14 }}>
          <View><Field testID="new-model" label="Model" value={name} onChangeText={setName} placeholder="Flat Tracker" autoCorrect={false} /></View>
          <View><Field testID="new-shaper" label="Shaper" value={maker} onChangeText={setMaker} placeholder="Christenson" autoCorrect={false} /></View>
        </View>
        <Pic board={{ type: type ?? 'SHORT' }} height={168} />
      </View>
      {suggestions.length > 0 && <Picks options={suggestions.map((shaper) => shaper.name)} picked={[]} onPick={setMaker} label={(shaper) => shaper} />}
      <View style={{ height: 18 }} />
      <Ask first title="What kind?"><Picks options={BOARD_TYPES} picked={type ? [type] : []} onPick={setType} /></Ask>
    </Frame>
  );
}
