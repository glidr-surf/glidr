import { useAuth } from '../src/context/AuthContext';
import { useTitle } from '../src/lib/useTitle';
import { useSheet } from '../src/sheet/SheetContext';
import { TextButton } from '../src/ui/Button';
import { EmptyShelf } from '../src/ui/EmptyShelf';
import { Page, Trouble } from '../src/ui/Page';
import { SurferRack } from '../src/ui/SurferRack';
import { Display, T } from '../src/ui/T';
import { useLayout } from '../src/ui/useLayout';

export default function YouPage() {
  const { auth, enter } = useAuth();
  if (auth.status === 'member') return <SurferRack surferId={auth.user.id} />;
  if (auth.status === 'restoring') return <Trouble state={{ status: 'loading' }} />;
  if (auth.status === 'unreachable') return <Trouble state={{ status: 'failed', retry: () => void enter() }} />;
  return <EmptyRack />;
}

function EmptyRack() {
  useTitle('Your rack');
  const { asMember } = useSheet();
  const { wide } = useLayout();
  return (
    <Page>
      <Display size={wide ? 104 : 58} role="heading" style={{ marginTop: 16 }}>{'Your rack\nis empty'}</Display>
      <T style={{ marginTop: 12, marginBottom: 32, maxWidth: 480 }}>Every board you rate goes on here.</T>
      <EmptyShelf />
      <TextButton testID="sign-in" onPress={() => asMember(() => undefined)}>Been here before? Sign in</TextButton>
    </Page>
  );
}
