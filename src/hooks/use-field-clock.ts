import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { homeClock } from '@/ui/home-briefing';
import { deviceTimeZone } from '@/ui/field-tasks';

export function useFieldClock(revision: number) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const refresh = () => {
      clearTimeout(timer);
      const date = new Date();
      setNow(date);
      timer = setTimeout(refresh, 60_000 - date.getTime() % 60_000);
    };
    refresh();
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') refresh();
    });
    return () => {
      clearTimeout(timer);
      subscription.remove();
    };
  }, [revision]);

  const timeZone = deviceTimeZone();
  return { now, timeZone, ...homeClock(now, timeZone) };
}
