import { Stack } from 'expo-router';
import { useFonts } from 'expo-font';
import { useEffect } from 'react';
import { AuthProvider, useAuth } from '../src/context/AuthContext';
import { refreshCatalogue } from '../src/lib/catalogue';
import { useHeadStart } from '../src/lib/headStart';
import { SheetProvider } from '../src/sheet/SheetProvider';
import { colors } from '../src/theme';
import { Bar } from '../src/ui/Bar';

const FONTS = {
  BebasNeue_400Regular: require('../assets/fonts/BebasNeue_400Regular.ttf'),
  DMSans_400Regular: require('../assets/fonts/DMSans_400Regular.ttf'),
  DMSans_600SemiBold: require('../assets/fonts/DMSans_600SemiBold.ttf'),
  DMSans_700Bold: require('../assets/fonts/DMSans_700Bold.ttf'),
};

const FIRST_SCREEN_MS = 600;

function KeepUp() {
  const { user } = useAuth();
  useHeadStart(user?.id);
  useEffect(() => {
    const timer = setTimeout(() => void refreshCatalogue(), FIRST_SCREEN_MS);
    return () => clearTimeout(timer);
  }, []);
  return null;
}

export default function RootLayout() {
  const [fontsLoaded] = useFonts(FONTS);
  if (!fontsLoaded) return null;

  return (
    <AuthProvider>
      <KeepUp />
      <SheetProvider>
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: colors.paper },
            animation: 'none',
          }}
        />
        <Bar />
      </SheetProvider>
    </AuthProvider>
  );
}
