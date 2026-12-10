import 'react-native-gesture-handler';
import Nav from './Components/src/nav';
import { NavigationContainer } from '@react-navigation/native';
import { AuthProvider } from './Components/src/MyContext';
import React, { useEffect } from 'react';
import * as SplashScreen from 'expo-splash-screen';
import {
  Inter_300Light,
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  Inter_800ExtraBold,
  useFonts,
} from '@expo-google-fonts/inter';

SplashScreen.preventAutoHideAsync().catch(() => {});





export default function App() {
  const [fontsLoaded, fontError] = useFonts({
    Inter_300Light,
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    Inter_800ExtraBold,
  });

  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) {
    return null;
  }

  return (
    <AuthProvider>
      <NavigationContainer>
        <Nav />
      </NavigationContainer>
       
   </AuthProvider>
  
  

  );
}



