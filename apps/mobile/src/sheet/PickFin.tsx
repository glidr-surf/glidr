import { useState } from 'react';
import { View } from 'react-native';
import type { Fin } from '@glidr/data';
import { useFins } from '../lib/useFins';
import { Button, TextButton } from '../ui/Button';
import { FinRow } from '../ui/Fins';
import { PENDING } from '../ui/Community';
import { Pick as Choice } from '../ui/Picks';
import { T } from '../ui/T';
import { Field, Frame, SearchField } from './Frame';

export type FinChoice = Pick<Fin, 'maker' | 'name' | 'pending'> & { id?: string };

const PROMPT = 'Fins or maker';

export function PickFin({ title, onPick, onBack }: { title: string; onPick: (fin: FinChoice) => void; onBack?: () => void }) {
  const [search, setSearch] = useState('');
  const [acknowledged, setAcknowledged] = useState(false);
  const [missing, setMissing] = useState<{ maker: string; name: string } | null>(null);
  const typed = search.trim();
  const { fins, status, ...rest } = useFins({ search: typed });

  if (missing) {
    const [maker, name] = [missing.maker.trim(), missing.name.trim()];
    return (
      <Frame title="New fins" onBack={() => { setAcknowledged(false); setMissing(null); }} foot={<Button testID="use-fin" label="Use them" disabled={!maker || !name || !acknowledged} onPress={() => onPick({ maker, name })} />}>
        <View style={{ gap: 12 }}>
          <View><Field testID="new-fin" label="Model" value={missing.name} onChangeText={(text) => setMissing({ ...missing, name: text })} placeholder="Performer" autoCorrect={false} /></View>
          <View><Field testID="new-fin-maker" label="Maker" value={missing.maker} onChangeText={(text) => setMissing({ ...missing, maker: text })} placeholder="FCS" autoCorrect={false} autoFocus /></View>
          <T>{PENDING}</T>
          <Choice testID="ack-pending" label="I understand" on={acknowledged} onPress={() => setAcknowledged(!acknowledged)} />
        </View>
      </Frame>
    );
  }

  return (
    <Frame title={title} onBack={onBack} fixed={<SearchField testID="find-fin" value={search} onChangeText={setSearch} placeholder={PROMPT} aria-label={PROMPT} />}>
      <View style={{ minHeight: 320 }}>
        {status === 'failed' && <T style={{ paddingVertical: 20 }}>Couldn't load the fins. Try again in a sec.</T>}
        {fins.map((fin) => <FinRow key={fin.id} testID={`pick-fin-${fin.id}`} fin={fin} onPress={() => onPick(fin)} />)}
        {'hasMore' in rest && rest.hasMore && !typed && <T style={{ paddingVertical: 12 }}>Type a name to find the rest.</T>}
        <TextButton testID="add-fin" onPress={() => setMissing({ maker: '', name: typed })}>{typed ? `Add “${typed}”` : 'Not here? Add them'}</TextButton>
      </View>
    </Frame>
  );
}
