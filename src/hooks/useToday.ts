import { useSyncExternalStore } from 'react';
import { msUntilTomorrow, todayString } from '~/utils/today';
import { BUILD_TIMESTAMP } from '~/version';

const listeners = new Set<() => void>();
let midnight: ReturnType<typeof setTimeout> | undefined;

const checkDay = () => {
  clearTimeout(midnight);
  midnight = setTimeout(checkDay, msUntilTomorrow());
  listeners.forEach((listener) => listener());
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  if (listeners.size === 1) {
    midnight = setTimeout(checkDay, msUntilTomorrow());
    window.addEventListener('focus', checkDay);
    window.addEventListener('pageshow', checkDay);
    document.addEventListener('visibilitychange', checkDay);
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size > 0) return;
    clearTimeout(midnight);
    window.removeEventListener('focus', checkDay);
    window.removeEventListener('pageshow', checkDay);
    document.removeEventListener('visibilitychange', checkDay);
  };
};
const getBuildDay = () => BUILD_TIMESTAMP.slice(0, 10);

export const useToday = () => useSyncExternalStore(subscribe, todayString, getBuildDay);
