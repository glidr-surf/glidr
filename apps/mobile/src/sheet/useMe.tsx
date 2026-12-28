import { useState } from 'react';
import { View } from 'react-native';
import { RequestError, updateSurfer, type Surfer } from '@glidr/data';
import { useAuth } from '../context/AuthContext';
import { refreshScreens } from '../lib/load';
import { postingProblem } from '../lib/posting';
import { supabase } from '../lib/supabase';
import { colors } from '../theme';
import { Pick } from '../ui/Picks';
import { Small } from '../ui/T';
import { Field } from './Frame';

export function useMe(user: Surfer) {
  const { enter } = useAuth();
  const [me, setMe] = useState({ username: user.username, height: user.height ?? '', weight: user.weight ?? '', shareSize: user.shareSize ?? false });
  const [state, setState] = useState<{ status: 'ready' | 'saving' } | { status: 'failed'; message: string }>({ status: 'ready' });

  const save = async (): Promise<Surfer | undefined> => {
    const username = me.username.trim();
    if (!username) { setState({ status: 'failed', message: 'Choose a name to show with your opinions.' }); return; }
    if (username === user.username && me.height === (user.height ?? '') && me.weight === (user.weight ?? '') && me.shareSize === !!user.shareSize) return user;
    setState({ status: 'saving' });
    try {
      await updateSurfer(supabase, user.id, { username, height: me.height.trim(), weight: me.weight.trim(), shareSize: me.shareSize });
      const current = await enter();
      if (current.status !== 'member') throw new Error('Profile unavailable');
      refreshScreens();
      return current.user;
    } catch (error) {
      setState({ status: 'failed', message: error instanceof RequestError && error.code === '23505' ? 'Someone already has that name.' : postingProblem(error) });
    }
  };

  const nameField = <Field testID="my-name" label="Public name (pseudonym or real name)" value={me.username} onChangeText={(username) => setMe({ ...me, username })} autoCapitalize="none" autoCorrect={false} maxLength={30} />;
  const sizeFields = <View style={{ marginTop: 16, gap: 8 }}>
    <Small>Height and weight are optional and private by default. Glidr uses them to find opinions from surfers your size.</Small>
    <View style={{ flexDirection: 'row', gap: 12 }}>
      <Field testID="my-height" label="Height" value={me.height} onChangeText={(height) => setMe({ ...me, height })} placeholder={`5'10" or 178 cm`} />
      <Field testID="my-weight" label="Weight" value={me.weight} onChangeText={(weight) => setMe({ ...me, weight })} placeholder="165 lbs or 75 kg" />
    </View>
    <Pick testID="share-size" label="Show my exact size publicly" on={me.shareSize} onPress={() => setMe({ ...me, shareSize: !me.shareSize })} />
    <Small>{me.shareSize ? 'Your exact height and weight will be public on your profile and opinions.' : 'Only you can see your exact height and weight.'}</Small>
    {state.status === 'failed' && <Small role="alert" color={colors.red}>{state.message}</Small>}
  </View>;
  return { status: state.status, save, nameField, sizeFields };
}
