import type { Performance } from '~/types';

export const todayString = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
};

export const isFutureEvent = (performance: Performance, today = todayString()) =>
  performance.date > today;

const toUtc = (date: string) => {
  const [year, month, day] = date.split('-').map(Number);
  return Date.UTC(year!, month! - 1, day!);
};

export const daysFromToday = (date: string, today = todayString()) =>
  Math.round((toUtc(date) - toUtc(today)) / 86400000);
