import { useState } from 'react';
import { View } from 'react-native';
import { RequestError, updateSurfer, type Surfer } from '@glidr/data';
import { useAuth } from '../context/AuthContext';
import { refreshScreens } from '../lib/load';
import { supabase } from '../lib/supabase';
import { Field } from './Frame';

export function useMe(user: Surfer) {
  const { enter } = useAuth();
  const [me, setMe] = useState({ username: user.username, height: user.height ?? '', weight: user.weight ?? '' });
  const [status, setStatus] = useState<'ready' | 'saving' | 'taken' | 'failed'>('ready');

  const save = async (): Promise<boolean> => {
    const username = me.username.trim();
    if (!username) return false;
    if (username === user.username && me.height === (user.height ?? '') && me.weight === (user.weight ?? '')) return true;
    setStatus('saving');
    try {
      await updateSurfer(supabase, user.id, { username, height: me.height.trim(), weight: me.weight.trim() });
      await enter();
      refreshScreens();
      return true;
    } catch (error) {
      setStatus(error instanceof RequestError && error.code === '23505' ? 'taken' : 'failed');
      return false;
    }
  };

  const nameField = (label: string) => (
    <Field
      testID="my-name"
      label={label}
      value={me.username}
      onChangeText={(username) => { setMe({ ...me, username }); setStatus('ready'); }}
      autoCapitalize="none"
      autoCorrect={false}
      maxLength={30}
      problem={status === 'taken' ? "Someone's already got that one." : status === 'failed' ? "Couldn't save that. Try again in a sec." : undefined}
    />
  );
  const sizeFields = (
    <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
      <Field testID="my-height" label="Height" value={me.height} onChangeText={(height) => setMe({ ...me, height })} placeholder={`5'10" or 178 cm`} />
      <Field testID="my-weight" label="Weight" value={me.weight} onChangeText={(weight) => setMe({ ...me, weight })} placeholder="165 lbs or 75 kg" />
    </View>
  );
  return { status, save, nameField, sizeFields };
}
