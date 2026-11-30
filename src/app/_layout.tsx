
import {
  Lexend_400Regular,
  Lexend_600SemiBold,
  Lexend_700Bold,
  useFonts,
} from '@expo-google-fonts/lexend';
import { Stack } from 'expo-router';

export default function RootLayout() {
  const [loaded] = useFonts({
    Lexend_400Regular,
    Lexend_600SemiBold,
    Lexend_700Bold,
    OpenDyslexic_Regular: require('open-dyslexic/ttf/OpenDyslexic-Regular.ttf'),
    OpenDyslexic_Bold: require('open-dyslexic/ttf/OpenDyslexic-Bold.ttf'),
  });

  if (!loaded) return null;

  return <Stack screenOptions={{ headerShown: false }} />;
}