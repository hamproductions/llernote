import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

type Entry = { url: string };
const site = 'https://example.com/llernote/';

const worker = () => {
  let online = true;
  const kept = new Map<string, unknown>();
  const listeners = new Map<string, (event: unknown) => void>();
  const cache = {
    match: async ({ url }: Entry) => kept.get(url),
    put: async ({ url }: Entry, response: unknown) => void kept.set(url, response),
    keys: async () => [...kept.keys()].map((url) => ({ url })),
    delete: async ({ url }: Entry) => kept.delete(url)
  };
  const self = {
    registration: { scope: site },
    location: new URL(site),
    addEventListener: (type: string, listener: (event: unknown) => void) =>
      listeners.set(type, listener)
  };
  new Function('self', 'caches', 'fetch', readFileSync('public/sw.js', 'utf8'))(
    self,
    { open: async () => cache },
    async ({ url }: Entry) => {
      if (!online) throw new TypeError('offline');
      return { status: 200, clone: () => ({ url }) };
    }
  );
  const load = async (path: string) => {
    const waits: Promise<unknown>[] = [];
    let answer: Promise<unknown> | undefined;
    listeners.get('fetch')!({
      request: { url: site + path, method: 'GET', mode: 'cors' },
      respondWith: (response: Promise<unknown>) => (answer = response),
      waitUntil: (work: Promise<unknown>) => waits.push(work)
    });
    const response = (await answer) as Entry;
    await Promise.all(waits);
    return response.url;
  };
  return {
    goOffline: () => (online = false),
    load,
    kept: () => [...kept.keys()].map((url) => url.slice(site.length))
  };
};

it('keeps only the newest copy of a data file and everything else', async () => {
  const { load, kept } = worker();
  await load('assets/static/song-info.aaaaaaa1.json');
  await load('assets/static/setlists.aaaaaaa1.json');
  await load('assets/chunks/chunk-aaaaaaa1.js');
  await load('assets/chunks/chunk-bbbbbbb2.js');
  await load('assets/static/song-info.bbbbbbb2.json');
  expect(kept()).toEqual([
    'assets/static/setlists.aaaaaaa1.json',
    'assets/chunks/chunk-aaaaaaa1.js',
    'assets/chunks/chunk-bbbbbbb2.js',
    'assets/static/song-info.bbbbbbb2.json'
  ]);
});

it('answers a page from before a data update with the copy that is still there', async () => {
  const { load, goOffline } = worker();
  await load('assets/static/song-info.aaaaaaa1.json');
  await load('assets/static/song-info.bbbbbbb2.json');
  goOffline();
  expect(await load('assets/static/song-info.aaaaaaa1.json')).toBe(
    `${site}assets/static/song-info.bbbbbbb2.json`
  );
});
