import eventernoteMap from '../../data/eventernote-map.json';
import { performanceById } from './core';
import type { Performance } from '~/types';

export const eventernoteIdByPerformanceId = new Map(
  Object.entries(eventernoteMap as Record<string, string>)
);
export const performanceByEventernoteId = new Map(
  [...eventernoteIdByPerformanceId]
    .map(([performanceId, eventernoteId]) => [eventernoteId, performanceById.get(performanceId)])
    .filter((entry): entry is [string, Performance] => entry[1] !== undefined)
);
