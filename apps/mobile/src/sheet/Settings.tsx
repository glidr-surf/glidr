import { useState } from 'react';
import { View } from 'react-native';
import { deleteAccount, type Surfer } from '@glidr/data';
import { useAuth } from '../context/AuthContext';
import { refreshScreens } from '../lib/load';
import { supabase } from '../lib/supabase';
import { colors } from '../theme';
import { Button, TextButton } from '../ui/Button';
import { T } from '../ui/T';
import { Ask, Frame } from './Frame';
import { useSheet } from './SheetContext';
import { useMe } from './useMe';

export function Settings({ step }: { step: 'settings' | 'size' }) {
  const { user } = useAuth();
  return user && <MySettings user={user} step={step} />;
}

function MySettings({ user, step }: { user: Surfer; step: 'settings' | 'size' }) {
  const { signOut } = useAuth();
  const { close, say } = useSheet();
  const { status, save, nameField, sizeFields } = useMe(user);
  const [leaving, setLeaving] = useState<'no' | 'asked' | 'going' | 'failed'>('no');

  const leave = async () => {
    setLeaving('going');
    try {
      await deleteAccount(supabase, user.id);
      await signOut();
      refreshScreens();
      close();
      say('Gone. Like it never happened.');
    } catch {
      setLeaving('failed');
    }
  };

  return (
    <Frame
      title={step === 'size' ? 'What size are you?' : 'Settings'}
      foot={<Button testID="save-me" label={status === 'saving' ? 'Saving' : 'Save'} disabled={status === 'saving'} onPress={async () => { if (await save()) close(); }} />}
    >
      {step === 'size' ? <T>We'll put opinions from surfers within ten pounds of you first.</T> : nameField('Name')}
      {sizeFields}
      {step === 'settings' && (
        <View style={{ marginTop: 20 }}>
          <Ask>
            <TextButton testID="sign-out" onPress={async () => { close(); await signOut(); }}>Sign out</TextButton>
            {leaving === 'no' ? (
              <TextButton testID="delete-account" color={colors.red} onPress={() => setLeaving('asked')}>Delete my account</TextButton>
            ) : (
              <View style={{ gap: 12, marginTop: 8 }}>
                <T>{leaving === 'failed' ? "Couldn't delete it. Try again in a sec." : 'Your opinions, photos and votes go for good. No undo.'}</T>
                <Button look="danger" testID="confirm-delete" label={leaving === 'going' ? 'Deleting' : 'Delete it all'} disabled={leaving === 'going'} onPress={leave} />
                <Button look="quiet" label="Keep it" onPress={() => setLeaving('no')} />
              </View>
            )}
          </Ask>
        </View>
      )}
    </Frame>
  );
}
