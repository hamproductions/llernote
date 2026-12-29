import { afterEach, describe, expect, it, vi } from 'vitest';
import { dayBefore, msUntilTomorrow, todayString } from '../today';

describe('todayString', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it.each([
    ['2026-12-31T14:59:59Z', '2026-12-31'],
    ['2026-12-31T15:00:00Z', '2027-01-01'],
    ['2027-01-01T14:59:59Z', '2027-01-01']
  ])('is the Japanese day at %s', (now, day) => {
    vi.useFakeTimers({ now: new Date(now) });
    expect(todayString()).toBe(day);
  });

  it('counts down to midnight in Japan', () => {
    vi.useFakeTimers({ now: new Date('2026-12-31T23:59:00+09:00') });
    expect(msUntilTomorrow()).toBe(60_000);
  });

  it('knows the day before New Year', () => {
    expect(dayBefore('2027-01-01')).toBe('2026-12-31');
  });
});
