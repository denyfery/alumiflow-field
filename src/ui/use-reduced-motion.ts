import { useEffect, useState } from 'react';
import { useFieldPreferences } from '@/ui/preferences';
import { AccessibilityInfo } from 'react-native';

export function useReducedMotion() {
  const {motion}=useFieldPreferences();
  const [reduced, setReduced] = useState<boolean | null>(null);

  useEffect(() => {
    let active = true;
    AccessibilityInfo.isReduceMotionEnabled().then(value => {
      if (active) setReduced(current => current ?? value);
    }).catch(() => {
      if (active) setReduced(current => current ?? true);
    });
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    return () => {
      active = false;
      subscription.remove();
    };
  }, []);

  return !motion ? true : reduced;
}
