import { act } from '@testing-library/react';
import { hydrateRoot } from 'react-dom/client';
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
    act(() => {
      hydrateRoot(container, <Today />, { onRecoverableError });
    });
    expect(onRecoverableError).not.toHaveBeenCalled();
    expect(container.textContent).toBe('2026-12-28');
  });
});
