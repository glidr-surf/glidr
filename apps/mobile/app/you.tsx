import { View } from 'react-native';
import { useAuth } from '../src/context/AuthContext';
import { useBoards } from '../src/lib/useBoards';
import { useTitle } from '../src/lib/useTitle';
import { useSheet } from '../src/sheet/SheetContext';
import { TextButton } from '../src/ui/Button';
import { Foot, Top, Trouble } from '../src/ui/Page';
import { Rack } from '../src/ui/Rack';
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
  const { boards, more } = useBoards({});
  return (
    <Rack
      boards={boards}
      onMore={more}
      foot={<Foot />}
      head={(
        <View style={{ paddingBottom: 32 }}>
          <Top />
          <Display size={wide ? 104 : 58} role="heading" style={{ marginTop: 16 }}>{'Your rack\nis empty'}</Display>
          <T style={{ marginTop: 12, maxWidth: 480 }}>Tap a board you've ridden and give it some stars. That's your rack started.</T>
          <TextButton testID="sign-in" onPress={() => asMember(() => undefined)}>Been here before? Sign in</TextButton>
        </View>
      )}
    />
  );
}
