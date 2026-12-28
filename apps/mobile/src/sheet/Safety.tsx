import { useState } from 'react';
import { View } from 'react-native';
import { getBlocked, reportContent, setBlocked } from '@glidr/data';
import { useAuth } from '../context/AuthContext';
import { forgetReader, refreshEverything } from '../lib/catalogue';
import { useLoad } from '../lib/load';
import { supabase } from '../lib/supabase';
import { colors } from '../theme';
import { Button, TextButton } from '../ui/Button';
import { PolicyLinks } from '../ui/Community';
import { Small, T } from '../ui/T';
import { Field, Frame } from './Frame';
import { useSheet } from './SheetContext';

export type SafetyTarget = { kind: 'board' | 'fin' | 'surfer'; id: string; userId: string; username: string };

export function SafetyControls({ target }: { target: SafetyTarget }) {
  const { open, asMember } = useSheet();
  const start = (step: 'report' | 'block') => asMember((me) => { if (me.id !== target.userId) open({ step, target }); });
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 16 }}>
    <TextButton testID={`report-${target.id}`} onPress={() => start('report')}>Report {target.kind === 'surfer' ? 'surfer' : 'opinion'}</TextButton>
    <TextButton testID={`block-${target.id}`} onPress={() => start('block')}>Block surfer</TextButton>
  </View>;
}

export function Safety({ step, target }: { step: 'report' | 'block'; target: SafetyTarget }) {
  const { close, say } = useSheet();
  const [reason, setReason] = useState('');
  const [status, setStatus] = useState<'ready' | 'sending' | 'failed'>('ready');
  const report = step === 'report';
  const send = async () => {
    setStatus('sending');
    try {
      if (report) await reportContent(supabase, target.kind, target.id, reason.trim());
      else { await setBlocked(supabase, target.userId, true); forgetReader(); }
      close();
      say(report ? 'Report sent to Glidr for review.' : `${target.username} blocked.`);
    } catch { setStatus('failed'); }
  };
  return <Frame title={report ? 'Report to Glidr' : `Block ${target.username}?`} foot={<Button testID="confirm-safety" label={status === 'sending' ? 'Sending' : report ? 'Send report' : 'Block surfer'} disabled={status === 'sending' || (report && !reason.trim())} onPress={send} />}>
    {report ? <Field testID="report-reason" label="Why are you reporting this?" maxLength={500} value={reason} onChangeText={setReason} /> : <T>You won’t see this surfer’s opinions while signed in. You can unblock them in Settings.</T>}
    <PolicyLinks pages={['community']} />
    {status === 'failed' && <Small role="alert" color={colors.red}>That didn’t go through. Try again, or contact Glidr through community help.</Small>}
  </Frame>;
}

export function BlockedSurfers() {
  const { user } = useAuth();
  const { say } = useSheet();
  const list = useLoad({ key: `blocked/${user!.id}`, load: () => getBlocked(supabase) });
  const [busy, setBusy] = useState<string>();
  const unblock = async (id: string) => {
    setBusy(id);
    try { await setBlocked(supabase, id, false); forgetReader(); refreshEverything(); say('Surfer unblocked.'); }
    catch { say('Couldn’t unblock that surfer. Try again.'); }
    finally { setBusy(undefined); }
  };
  return <View style={{ gap: 8 }}>
    <T weight="strong">Blocked surfers</T>
    {list.status === 'failed' ? <TextButton onPress={list.retry}>Couldn’t load blocked surfers. Try again</TextButton> : list.status === 'loading' ? <Small>Loading</Small> : list.data.length === 0 ? <Small>No blocked surfers.</Small> : list.data.map(({ id, username }) => <Button small look="quiet" key={id} testID={`unblock-${id}`} label={busy === id ? 'Unblocking' : `Unblock ${username}`} disabled={!!busy} onPress={() => unblock(id)} />)}
  </View>;
}
