import type { Performance } from '~/types';

export const todayString = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
};

export const isFutureEvent = (performance: Performance) => performance.date > todayString();

export const daysFromToday = (date: string) => {
  const now = new Date();
  const todayUtc = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const [year, month, day] = date.split('-').map(Number);
  return Math.round((Date.UTC(year!, month! - 1, day!) - todayUtc) / 86400000);
};
