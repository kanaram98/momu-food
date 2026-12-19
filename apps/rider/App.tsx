import { useEffect, useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import { NavigationContainer, DefaultTheme } from '@react-navigation/native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
import { MaterialCommunityIcons } from '@expo/vector-icons';
// One file per weight, so only the 4 fonts we use go into the app.
import { Baloo2_700Bold } from '@expo-google-fonts/baloo-2/700Bold';
import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { Inter_700Bold } from '@expo-google-fonts/inter/700Bold';
import { colors } from '@momu/tokens';
import { loadToken, setOnLoggedOut } from './src/api';
import { setUpOfferChannel } from './src/background';
import { SignedIn } from './src/navigation';
import { LoginScreen } from './src/screens/LoginScreen';
import { Loading } from './src/ui';

const queryClient = new QueryClient({ defaultOptions: { queries: { retry: 1 } } });
const theme = { ...DefaultTheme, colors: { ...DefaultTheme.colors, background: colors.background, primary: colors.brand } };

/** Momu Rider: Login, or the signed-in screens (Setup, Home, Profile, Help …). */
export default function App() {
  const [fontsLoaded] = useFonts({ Baloo2_700Bold, Inter_400Regular, Inter_600SemiBold, Inter_700Bold, ...MaterialCommunityIcons.font });
  const [signedIn, setSignedIn] = useState<boolean | null>(null);

  useEffect(() => {
    setOnLoggedOut(() => {
      queryClient.clear();
      setSignedIn(false);
    });
    void loadToken().then((t) => setSignedIn(!!t));
    void setUpOfferChannel();
  }, []);

  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <StatusBar style={signedIn ? 'dark' : 'light'} />
        {!fontsLoaded || signedIn === null ? (
          <Loading />
        ) : signedIn ? (
          <NavigationContainer theme={theme}>
            <SignedIn />
          </NavigationContainer>
        ) : (
          <LoginScreen onLoggedIn={() => setSignedIn(true)} />
        )}
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
