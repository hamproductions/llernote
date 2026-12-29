import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RETRY_MS, useAsyncData } from '../useAsyncData';

describe('useAsyncData', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });
  afterEach(() => vi.useRealTimers());
  const settle = (ms = 0) => act(() => vi.advanceTimersByTimeAsync(ms));

  it('tries again by itself after a failed download', async () => {
    const load = vi.fn().mockRejectedValueOnce(new Error('503')).mockResolvedValue('data');
    const { result } = renderHook(() => useAsyncData(load));
    await settle();
    expect(result.current).toBeUndefined();
    await settle(RETRY_MS);
    expect(result.current).toBe('data');
    await settle(RETRY_MS * 3);
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('tries again at once when the page is looked at', async () => {
    const load = vi.fn().mockRejectedValueOnce(new Error('503')).mockResolvedValue('data');
    const { result } = renderHook(() => useAsyncData(load));
    await settle();
    act(() => void document.dispatchEvent(new Event('visibilitychange')));
    await settle();
    expect(result.current).toBe('data');
  });

  it('stops when nobody shows the data any more', async () => {
    const load = vi.fn().mockRejectedValue(new Error('503'));
    const { unmount } = renderHook(() => useAsyncData(load));
    await settle();
    unmount();
    await settle(RETRY_MS * 3);
    expect(load).toHaveBeenCalledTimes(1);
  });
});
