import { useEffect } from 'react';
import { Platform } from 'react-native';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts } from 'expo-font';
import { AuthProvider } from '../src/context/AuthContext';
import { SheetProvider } from '../src/sheet/SheetProvider';
import { colors } from '../src/theme';
import { Bar } from '../src/ui/Bar';

const FONTS = {
  BebasNeue_400Regular: require('../assets/fonts/BebasNeue_400Regular.ttf'),
  DMSans_400Regular: require('../assets/fonts/DMSans_400Regular.ttf'),
  DMSans_500Medium: require('../assets/fonts/DMSans_500Medium.ttf'),
  DMSans_700Bold: require('../assets/fonts/DMSans_700Bold.ttf'),
};

void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [fontsLoaded] = useFonts(FONTS);

  useEffect(() => {
    if (fontsLoaded) void SplashScreen.hideAsync();
  }, [fontsLoaded]);

  if (!fontsLoaded) return null;

  return (
    <AuthProvider>
      <SheetProvider>
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: colors.paper },
            animation: Platform.OS === 'web' ? 'none' : 'default',
          }}
        />
        <Bar />
      </SheetProvider>
    </AuthProvider>
  );
}
