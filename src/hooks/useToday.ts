import { useSyncExternalStore } from 'react';
import { todayString } from '~/utils/today';
import { BUILD_TIMESTAMP } from '~/version';

const subscribe = () => () => {};
const getBuildDay = () => BUILD_TIMESTAMP.slice(0, 10);

export const useToday = () => useSyncExternalStore(subscribe, todayString, getBuildDay);
