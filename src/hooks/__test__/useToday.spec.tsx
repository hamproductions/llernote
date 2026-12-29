import { act, render, screen } from '@testing-library/react';
import { hydrateRoot, type Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useToday } from '../useToday';

vi.mock('~/version', () => ({ BUILD_TIMESTAMP: '2026-12-26T18:01:00.000Z' }));

function Today() {
  return <p>{useToday()}</p>;
}

describe('useToday', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('hydrates a page built on an earlier day and then shows the current day', () => {
    vi.useFakeTimers({ now: new Date(2026, 11, 28, 9) });
    const container = document.createElement('div');
    container.innerHTML = renderToString(<Today />);
    expect(container.textContent).toBe('2026-12-26');
    const onRecoverableError = vi.fn();
    let root!: Root;
    act(() => {
      root = hydrateRoot(container, <Today />, { onRecoverableError });
    });
    expect(onRecoverableError).not.toHaveBeenCalled();
    expect(container.textContent).toBe('2026-12-28');
    act(() => root.unmount());
  });

  it('turns to the new day at midnight in Japan in a page that stays open', () => {
    vi.useFakeTimers({ now: new Date('2026-12-31T23:50:00+09:00') });
    render(<Today />);
    expect(screen.getByText('2026-12-31')).not.toBeNull();
    act(() => vi.advanceTimersByTime(10 * 60_000));
    expect(screen.getByText('2027-01-01')).not.toBeNull();
    act(() => vi.advanceTimersByTime(24 * 3_600_000));
    expect(screen.getByText('2027-01-02')).not.toBeNull();
  });

  it.each([
    ['focus', () => window],
    ['pageshow', () => window],
    ['visibilitychange', () => document]
  ] as const)('shows the new day after sleep on %s', (event, target) => {
    vi.useFakeTimers({ now: new Date('2026-12-31T21:00:00+09:00') });
    render(<Today />);
    vi.setSystemTime(new Date('2027-01-01T09:00:00+09:00'));
    act(() => void target().dispatchEvent(new Event(event)));
    expect(screen.getByText('2027-01-01')).not.toBeNull();
  });
});
