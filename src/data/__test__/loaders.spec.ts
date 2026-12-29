import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

describe.each(['songs', 'setlists'] as const)('%s loader recovery', (kind) => {
  const loader = async () =>
    kind === 'songs'
      ? (await import('../songs')).loadSongData
      : (await import('../setlists')).loadSetlists;
  const payload = () => (kind === 'songs' ? [] : {});

  it('shares the pending request and retries after a network failure', async () => {
    const fetch = vi.fn().mockRejectedValueOnce(new Error('offline'));
    vi.stubGlobal('fetch', fetch);
    const load = await loader();
    const failed = load();

    expect(load()).toBe(failed);
    await expect(failed).rejects.toThrow('offline');
    fetch.mockResolvedValueOnce(new Response(JSON.stringify(payload())));
    await expect(load()).resolves.toBeDefined();
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('retries an HTTP failure instead of caching its JSON body', async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(new Response(JSON.stringify(payload()), { status: 503 }));
    vi.stubGlobal('fetch', fetch);
    const load = await loader();

    await expect(load()).rejects.toThrow('503');
    fetch.mockResolvedValueOnce(new Response(JSON.stringify(payload())));
    await expect(load()).resolves.toBeDefined();
    expect(fetch).toHaveBeenCalledTimes(2);
  });
});
