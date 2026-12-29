import type { Performance } from '~/types';

const DAY = 86_400_000;
const JAPAN_OFFSET = 9 * 3_600_000;

export const japaneseDay = (time: number) =>
  new Date(time + JAPAN_OFFSET).toISOString().slice(0, 10);

export const todayString = () => japaneseDay(Date.now());

export const msUntilTomorrow = () => DAY - ((Date.now() + JAPAN_OFFSET) % DAY);

export const isFutureEvent = (performance: Performance, today = todayString()) =>
  performance.date > today;

const toUtc = (date: string) => {
  const [year, month, day] = date.split('-').map(Number);
  return Date.UTC(year!, month! - 1, day!);
};

export const daysFromToday = (date: string, today = todayString()) =>
  Math.round((toUtc(date) - toUtc(today)) / DAY);

export const dayBefore = (date: string) => new Date(toUtc(date) - DAY).toISOString().slice(0, 10);
