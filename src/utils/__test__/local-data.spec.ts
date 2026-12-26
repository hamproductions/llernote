import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clearLocalData, getOwnKeys } from '../local-data';
import { reloadOnMissingFile } from '../stale-files';

describe('local data', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });
  afterEach(() => vi.unstubAllGlobals());

  it('deletes every LLerNote record and nothing of the-sorter', () => {
    const own = [
      'llernote-attendance',
      'llernote-mypick',
      'llernote:bingo:v1',
      'llernote:bingo:v1:grids',
      'lives-retired',
      'live-perfs-sort-timing',
      'mypick-live-state'
    ];
    const others = ['songs-sort-state', 'color-mode', 'i18nextLng'];
    for (const key of [...own, ...others]) localStorage.setItem(key, '1');
    expect(getOwnKeys().sort()).toEqual([...own].sort());
    clearLocalData();
    expect(Object.keys(localStorage).sort()).toEqual([...others].sort());
  });

  it('reloads once when a file of an older version is gone', () => {
    const reload = vi.fn();
    vi.stubGlobal('location', { reload });
    const stop = reloadOnMissingFile();
    const missing = () => new Event('vite:preloadError', { cancelable: true });
    const first = missing();
    window.dispatchEvent(first);
    window.dispatchEvent(missing());
    stop();
    expect(first.defaultPrevented).toBe(true);
    expect(reload).toHaveBeenCalledTimes(1);
  });
});
