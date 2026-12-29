import { FieldSyncFeedback } from '@/components/field-sync-status';
import { TaskFilterSession } from '@/ui/task-filter-session';
import type { ReactNode } from 'react';
import { FieldScreenMotion } from '@/components/field-screen-motion';
import { fieldNavigationMotion } from '@/ui/navigation-motion';
import {useFieldTheme} from '@/ui/theme-provider';
import { useReducedMotion } from '@/ui/use-reduced-motion';
import { View } from 'react-native';
import { BottomNavigation } from '@/components/workshop-kit';
import { Redirect, Stack } from 'expo-router';
import { useSession } from '@/auth/session-provider';
import { ScreenState } from '@/components/ScreenState';

export default function FieldLayout() {
  const theme=useFieldTheme();
  const reduced = useReducedMotion();
  const { status, profile } = useSession();

  if (status === 'loading') return <ScreenState message="Menyiapkan workspace…" />;
  if (status !== 'authenticated') return <Redirect href="/login" />;

  return <View style={{flex:1,backgroundColor:theme.colors.background}}><TaskFilterSession key={`${profile?.company.id}:${profile?.user.id}`}><FieldSyncFeedback><Stack screenLayout={renderFieldScreen} screenOptions={({route}) => ({ headerShown:false, contentStyle:{backgroundColor:theme.colors.background}, animation:fieldNavigationMotion(route.name,reduced), animationDuration:220 })} /><BottomNavigation/></FieldSyncFeedback></TaskFilterSession></View>;
}

function renderFieldScreen({children,route}:{children:ReactNode;route:{name:string}}) {
  return <FieldScreenMotion routeName={route.name}>{children}</FieldScreenMotion>;
}
