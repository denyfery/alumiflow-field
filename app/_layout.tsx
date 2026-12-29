import { LoginStoryboardProvider } from '@/ui/login-storyboard';
import { useLoginHandoff } from '@/ui/login-handoff-motion';
import { loginRouteAnimation, LOGIN_MOTION } from '@/ui/login-handoff-state';
import { StatusBar } from 'react-native';
import { useFieldPreferences } from '@/ui/preferences';
import { useReducedMotion } from '@/ui/use-reduced-motion';
import { Stack } from 'expo-router';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { SessionProvider } from '@/auth/session-provider';
import { PushNotificationProvider } from '@/notifications/push-provider';
import { SyncProvider } from '@/sync/sync-provider';
import { FieldThemeProvider } from '@/ui/theme-provider';

export default function RootLayout() {
  const {dark}=useFieldPreferences();
  const reduced = useReducedMotion();
  useLoginHandoff(); // Subscribe to the transient successful-login crossfade.
  return (
    <SafeAreaProvider><StatusBar barStyle={dark?'light-content':'dark-content'}/>
      <SessionProvider>
        <FieldThemeProvider>
          <SyncProvider>
            <PushNotificationProvider>
              <LoginStoryboardProvider><Stack screenOptions={{ headerShown: false, animation: reduced === false ? 'fade' : 'none', animationDuration:220 }}><Stack.Screen name="(auth)" options={{animation:'none'}} /><Stack.Screen name="(field)" options={{animation:loginRouteAnimation(reduced !== false),animationDuration:LOGIN_MOTION.nativeFade}} /></Stack></LoginStoryboardProvider>
            </PushNotificationProvider>
          </SyncProvider>
        </FieldThemeProvider>
      </SessionProvider>
    </SafeAreaProvider>
  );
}
