import { useCallback, useRef, type ReactNode } from 'react';
import { Animated, Easing } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { mainFieldScreens } from '@/ui/navigation-motion';
import { useReducedMotion } from '@/ui/use-reduced-motion';
import { useFieldTheme } from '@/ui/theme-provider';

/** Keep the navigator and form instances mounted; animate only the focused menu surface. */
export function FieldScreenMotion({ children, routeName }: { children: ReactNode; routeName: string }) {
  const theme = useFieldTheme();
  const reduced = useReducedMotion();
  const progress = useRef(new Animated.Value(1)).current;
  useFocusEffect(useCallback(() => {
    if (routeName === 'home' || reduced !== false || !mainFieldScreens.has(routeName)) { progress.setValue(1); return; }
    progress.setValue(0);
    const animation = Animated.timing(progress, {
      toValue: 1, duration: 190, easing: Easing.out(Easing.cubic), useNativeDriver: true,
    });
    animation.start();
    return () => { animation.stop(); progress.setValue(1); };
  }, [reduced, routeName, progress]));
  return <Animated.View style={{ flex:1,backgroundColor:theme.colors.background,opacity:progress,
    transform:[{translateY:progress.interpolate({inputRange:[0,1],outputRange:[6,0]})}],
  }}>{children}</Animated.View>;
}
