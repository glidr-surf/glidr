import { Stack, usePathname } from 'expo-router';
import { useFonts } from 'expo-font';
import { Fragment, useEffect, type ReactNode } from 'react';
import { AppearanceProvider } from '../src/context/AppearanceContext';
import { AuthProvider, useAuth } from '../src/context/AuthContext';
import { refreshCatalogue, useReaderGeneration } from '../src/lib/catalogue';
import { useHeadStart } from '../src/lib/headStart';
import { takeOver } from '../src/lib/start';
import { SheetProvider } from '../src/sheet/SheetProvider';
import { colors } from '../src/theme';
import { Bar } from '../src/ui/Bar';
import { Button } from '../src/ui/Button';

const FONTS = {
  BebasNeue_400Regular: require('../assets/fonts/BebasNeue_400Regular.ttf'),
  DMSans_400Regular: require('../assets/fonts/DMSans_400Regular.ttf'),
  DMSans_600SemiBold: require('../assets/fonts/DMSans_600SemiBold.ttf'),
  DMSans_700Bold: require('../assets/fonts/DMSans_700Bold.ttf'),
};

const FIRST_SCREEN_MS = 600;

function KeepUp() {
  const { auth, user } = useAuth();
  const generation = useReaderGeneration();
  const path = usePathname();
  useHeadStart(user?.id);
  useEffect(() => {
    if (auth.status !== 'member' && auth.status !== 'guest') return;
    const timer = setTimeout(() => void refreshCatalogue(), path === '/fins' ? 0 : FIRST_SCREEN_MS);
    return () => clearTimeout(timer);
  }, [auth.status, generation]);
  return null;
}

function Reader({ children }: { children: ReactNode }) {
  const { auth, enter } = useAuth();
  const generation = useReaderGeneration();
  const isIn = auth.status !== 'restoring';
  useEffect(() => { if (isIn) takeOver(); }, [isIn]);
  if (auth.status === 'restoring') return null;
  if (auth.status === 'unreachable') return <Button label="Can’t reach Glidr. Try again" onPress={() => void enter()} />;
  return <Fragment key={generation}>{children}</Fragment>;
}

const screenLayout = ({ children }: { children: ReactNode }) => <Reader>{children}</Reader>;

export default function RootLayout() {
  const [fontsLoaded] = useFonts(FONTS);
  if (!fontsLoaded) return null;

  return (
    <AppearanceProvider>
      <AuthProvider>
        <KeepUp />
        <SheetProvider>
          <Stack
            screenLayout={screenLayout}
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: colors.paper },
              animation: 'none',
            }}
          />
          <Bar />
        </SheetProvider>
      </AuthProvider>
    </AppearanceProvider>
  );
}
