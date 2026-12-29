import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { deleteAccount, downloadMyData, type Surfer } from '@glidr/data';
import { useAppearance } from '../context/AppearanceContext';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabase';
import { colors, TOUCH } from '../theme';
import { Button, TextButton } from '../ui/Button';
import { PolicyLinks } from '../ui/Community';
import { Switch } from '../ui/Picks';
import { Small, T } from '../ui/T';
import { Ask, Frame } from './Frame';
import { BlockedSurfers } from './Safety';
import { useSheet } from './SheetContext';
import { useMe } from './useMe';

export function Settings({ step }: { step: 'settings' | 'size' }) {
  const { user } = useAuth();
  if (user) return <MySettings user={user} step={step} />;
  return step === 'settings' ? <Frame title="Settings"><Appearance /></Frame> : null;
}

const modes = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
] as const;

function Appearance() {
  const { choice, choose } = useAppearance();
  return <Ask first title="Appearance">
    <View style={{ marginTop: 8 }}><Switch testID="appearance" options={modes} picked={choice} onPick={choose} /></View>
  </Ask>;
}

type Action = 'ready' | 'exporting' | 'export-failed' | 'confirm' | 'deleting' | 'delete-failed' | 'signing-out' | 'signout-failed' | { zip: Blob };

function ZipLink({ zip }: { zip: Blob }) {
  const [href, setHref] = useState('');
  useEffect(() => {
    const url = URL.createObjectURL(zip);
    setHref(url);
    return () => URL.revokeObjectURL(url);
  }, [zip]);
  return href ? <Pressable testID="save-zip" role="link" {...{ href, hrefAttrs: { download: 'glidr.zip' } }} style={{ minHeight: TOUCH, justifyContent: 'center' }}>
    <T weight="strong">Download glidr.zip</T>
  </Pressable> : null;
}

function MySettings({ user, step }: { user: Surfer; step: 'settings' | 'size' }) {
  const { signOut } = useAuth();
  const { close } = useSheet();
  const { status, save, nameField, sizeFields } = useMe(user);
  const [action, setAction] = useState<Action>('ready');
  const busy = status === 'saving' || action === 'exporting' || action === 'signing-out';

  const exportZip = async () => {
    setAction('exporting');
    try {
      const blob = await downloadMyData(supabase);
      if ((await supabase.session())?.user.id === user.id) setAction({ zip: blob });
    } catch { setAction('export-failed'); }
  };

  const leave = async () => {
    setAction('deleting');
    try { await deleteAccount(supabase, user.id); }
    catch { setAction('delete-failed'); return; }
    try { await signOut('deletion'); }
    catch { setAction('signout-failed'); }
  };
  const logOut = async () => {
    setAction('signing-out');
    try { await signOut(); }
    catch { setAction('signout-failed'); }
  };

  if (action === 'confirm' || action === 'delete-failed' || action === 'deleting') return <Frame locked={action === 'deleting'} title="Delete your account?" foot={<Button look="danger" testID="confirm-delete" label={action === 'deleting' ? 'Deleting' : 'Delete it all'} disabled={action === 'deleting'} onPress={leave} />}>
    <T>Your profile, opinions, photos, votes and private quiver will be permanently deleted from Glidr. This can’t be undone. Download your ZIP first if you want a copy.</T>
    {action === 'delete-failed' && <Small role="alert" color={colors.red}>Glidr couldn’t confirm deletion. Try again, or contact support through community help.</Small>}
    <PolicyLinks pages={['community']} />
    <Button look="quiet" testID="cancel-delete" label={action === 'delete-failed' ? 'Back to settings' : 'Keep my account'} disabled={action === 'deleting'} onPress={() => setAction('ready')} />
  </Frame>;

  return <Frame title={step === 'size' ? 'What size are you?' : 'Settings'} foot={<Button testID="save-me" label={status === 'saving' ? 'Saving' : 'Save'} disabled={busy} onPress={async () => { if (await save()) close(); }} />}>
    {step === 'size' ? <T>We'll put opinions from surfers near your weight first.</T> : <><Appearance />{nameField}</>}
    {sizeFields}
    {step === 'settings' && <View style={{ marginTop: 20 }}>
      <BlockedSurfers />
      <Ask title="Your data">
        {typeof action === 'object' ? <ZipLink zip={action.zip} /> : <Button testID="download-data" look="quiet" label={action === 'exporting' ? 'Preparing ZIP' : 'Prepare my data (ZIP)'} disabled={busy} onPress={exportZip} />}
        <Small>This archive contains your private data. Save it somewhere safe.</Small>
        {action === 'export-failed' && <Small role="alert" color={colors.red}>Couldn’t download your ZIP. Check your connection and try again.</Small>}
      </Ask>
      <PolicyLinks />
      <Ask>
        <Button small look="quiet" testID="sign-out" disabled={busy} label={action === 'signing-out' ? 'Signing out' : 'Sign out'} onPress={logOut} />
        {action === 'signout-failed' && <Small role="alert" color={colors.red}>Couldn’t clear this session. Try signing out again.</Small>}
        {!busy && <TextButton testID="delete-account" color={colors.red} onPress={() => setAction('confirm')}>Delete my account</TextButton>}
      </Ask>
    </View>}
  </Frame>;
}
