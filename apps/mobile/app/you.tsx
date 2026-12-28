import { View } from 'react-native';
import { useAuth } from '../src/context/AuthContext';
import { useTitle } from '../src/lib/useTitle';
import { useSheet } from '../src/sheet/SheetContext';
import { TextButton } from '../src/ui/Button';
import { EmptyQuiver } from '../src/ui/EmptyQuiver';
import { Page, Trouble } from '../src/ui/Page';
import { SurferQuiver } from '../src/ui/SurferQuiver';

export default function YouPage() {
  const { auth, enter } = useAuth();
  if (auth.status === 'member') return <SurferQuiver surferId={auth.user.id} />;
  if (auth.status === 'restoring') return <Trouble state={{ status: 'loading' }} />;
  if (auth.status === 'unreachable') return <Trouble state={{ status: 'failed', retry: () => void enter() }} />;
  return <GuestQuiver />;
}

function GuestQuiver() {
  useTitle('Your quiver');
  const { asMember } = useSheet();
  return (
    <Page>
      <View style={{ height: 24 }} />
      <EmptyQuiver />
      <View style={{ alignSelf: 'center', marginTop: 8 }}><TextButton testID="sign-in" onPress={() => asMember(() => undefined)}>Been here before? Sign in</TextButton></View>
    </Page>
  );
}
