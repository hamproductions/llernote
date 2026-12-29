const { chromium, webkit } = await import(process.env.PLAYWRIGHT_MODULE ?? 'playwright');
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const root = process.cwd() + '/';
const output = new URL('./qa-results/live/', pathToFileURL(root));
await mkdir(new URL('llernote/', output), { recursive: true });
await mkdir(new URL('mosaic/', output), { recursive: true });
const base = 'https://hamproductions.github.io/llernote/';
const mosaic = 'https://hamproductions.github.io/vibe-code-creations/mosaic/';
const pick = { cells: {}, config: { rows: ['group', 'unit', 'solo'].map((id) => ({ type: 'category', id })), columns: ['song', 'event'].map((slot) => ({ type: 'slot', slot })) }, updatedAt: '2026-12-29T00:00:00Z' };
const expectedWorker = createHash('sha256').update(await readFile(root + 'public/sw.js')).digest('hex');
const expectedMosaic = createHash('sha256').update(await readFile(root + 'qa-reference-mosaic-worker.js')).digest('hex');
const result = { at: new Date().toISOString(), engines: [] };
const ensureRoom = () => {
  const available = Number(execFileSync('df', ['-k', root], { encoding: 'utf8' }).trim().split('\n').at(-1).trim().split(/\s+/)[3]) / 1024 ** 2;
  if (process.env.CI !== 'true' && available < 10) throw new Error(`Disk safety stop: ${available.toFixed(2)} GiB free`);
};
let browser;
const deadline = setTimeout(() => { void browser?.close(); }, 10 * 60 * 1000);
const isolated = async () => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'en-US', colorScheme: 'light' });
  context.setDefaultTimeout(15000);
  await context.route(/googletagmanager|google-analytics|error-tracking|sentry\.io|personal\.ham-san\.net|youtube/, (route) => route.abort());
  await context.addInitScript((initial) => {
    localStorage.setItem('i18nextLng', 'en');
    if (!localStorage.getItem('llernote-mypick')) localStorage.setItem('llernote-mypick', JSON.stringify(initial));
  }, pick);
  return context;
};
const inspect = async (page) => {
  await page.waitForLoadState('networkidle');
  await page.getByRole('button', { name: 'Group Event', exact: true }).waitFor();
  return { available: await page.getByRole('button', { name: /^(Group|Unit|Solo) Event$/ }).count(), noOptions: await page.getByText('No Options', { exact: true }).count() };
};
try {
  for (const engine of ['WebKit', 'Chrome']) {
    ensureRoom();
    browser = engine === 'WebKit' ? await webkit.launch({ headless: true }) : await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-mock-keychain', '--password-store=basic', '--mute-audio'] });
    const record = { engine, version: browser.version(), visits: [] };
    result.engines.push(record);
    for (let visit = 1; visit <= 10; visit++) {
      ensureRoom();
      const context = await isolated();
      const page = await context.newPage();
      const item = { visit, errors: [] };
      record.visits.push(item);
      page.on('pageerror', (error) => item.errors.push(error.message));
      try {
        await page.goto(new URL('mypick', base).href);
        item.fresh = await inspect(page);
        await page.reload();
        item.reload = await inspect(page);
        if (visit === 1) {
          for (const category of ['Group', 'Unit', 'Solo']) {
            await page.getByRole('button', { name: `${category} Event`, exact: true }).click();
            const dialog = page.getByRole('dialog');
            await dialog.locator('[data-testid="pick-dialog-grid"] [role="button"], [data-testid="pick-dialog-list"] [role="button"]').first().click();
            await dialog.waitFor({ state: 'hidden' });
          }
          const cells = await page.evaluate(() => JSON.parse(localStorage.getItem('llernote-mypick')).cells);
          item.selectedCells = Object.keys(cells).length;
          await page.reload({ waitUntil: 'networkidle' });
          item.picksPersisted = await page.evaluate((expected) => JSON.stringify(JSON.parse(localStorage.getItem('llernote-mypick')).cells) === expected, JSON.stringify(cells));
          await page.screenshot({ path: new URL(`llernote/live-mypick-${engine.toLowerCase()}.png`, output).pathname, fullPage: true });
        }
      } catch (error) { item.error = error.message; }
      finally { await context.close(); }
      console.log(JSON.stringify({ engine, ...item }));
    }
    const context = await isolated();
    const page = await context.newPage();
    try {
      await page.goto(new URL('events', base).href, { waitUntil: 'networkidle' });
      await page.evaluate(() => { window.qaMarker = 'events-first'; });
      await page.getByRole('button', { name: 'Menu', exact: true }).click();
      await page.getByRole('link', { name: 'MyPick', exact: true }).click();
      await page.waitForURL(/\/llernote\/mypick/);
      record.eventsFirst = { ...await inspect(page), retainedDocument: await page.evaluate(() => window.qaMarker === 'events-first') };
      if (engine === 'WebKit') {
        await page.evaluate(() => localStorage.setItem('llernote-attendance', JSON.stringify(Object.fromEntries(['160', '592'].map((id) => [id, { performanceId: id, status: 'attended', watchType: 'live', createdAt: '2026-12-29T00:00:00Z', updatedAt: '2026-12-29T00:00:00Z' }])))));
        await page.goto(new URL('events?view=event-592', base).href, { waitUntil: 'networkidle' });
        const row = page.getByRole('dialog').getByRole('button', { name: 'View details: Snow halation', exact: true }).locator('..');
        record.witness = await row.innerText();
        await row.screenshot({ path: new URL('llernote/live-witness-gap.png', output).pathname });
      }
    } catch (error) { record.eventsFirstError = error.message; }
    finally { await context.close(); }
    if (engine === 'WebKit') {
      ensureRoom();
      const storage = await isolated();
      const tab = await storage.newPage();
      try {
        await tab.goto(new URL('sw.js', base).href);
        await tab.evaluate(async (home) => {
          await (await caches.open('neighbor-live-probe')).put(new URL('../vibe-code-creations/canary', home), new Response('keep'));
          await caches.open('llernote-obsolete-probe');
          localStorage.setItem('neighbor-live-probe', 'keep');
        }, base);
        await tab.goto(base, { waitUntil: 'networkidle' });
        await tab.evaluate(() => navigator.serviceWorker.ready);
        await tab.waitForFunction(() => navigator.serviceWorker.controller);
        await tab.reload({ waitUntil: 'networkidle' });
        record.storage = await tab.evaluate(async (home) => ({ neighborCache: await caches.has('neighbor-live-probe'), retiredRemoved: !(await caches.has('llernote-obsolete-probe')), neighborLocal: localStorage.getItem('neighbor-live-probe') === 'keep', workerHash: [...new Uint8Array(await crypto.subtle.digest('SHA-256', await (await fetch(new URL('sw.js', home), { cache: 'no-store' })).arrayBuffer()))].map((b) => b.toString(16).padStart(2, '0')).join('') }), base);
        record.storage.expectedHash = expectedWorker;
        await tab.waitForFunction(async (home) => Boolean(await (await caches.open('llernote-v2')).match(home)), base);
        await storage.setOffline(true);
        await tab.goto(new URL('release-offline-probe', base).href);
        await tab.locator('main').waitFor();
        record.offline = { url: tab.url(), text: await tab.locator('main').innerText() };
        await tab.screenshot({ path: new URL('llernote/live-offline-fallback.png', output).pathname, fullPage: true });
      } catch (error) { record.storageError = error.message; }
      finally { await storage.close(); }
    }
    if (engine === 'Chrome') {
      ensureRoom();
      const shared = await isolated();
      const tab = await shared.newPage();
      const cdp = await shared.newCDPSession(tab);
      await cdp.send('Network.enable');
      await cdp.send('Network.setBlockedURLs', { urls: ['*/lib/models/*', '*google-analytics*', '*googletagmanager*', '*sentry.io*'] });
      const blockedModels = [];
      const requests = new Map();
      cdp.on('Network.requestWillBeSent', (event) => requests.set(event.requestId, event.request.url));
      cdp.on('Network.loadingFailed', (event) => { if ((requests.get(event.requestId) ?? '').includes('/lib/models/')) blockedModels.push({ url: requests.get(event.requestId), reason: event.blockedReason }); });
      try {
        await tab.goto(mosaic);
        await tab.evaluate(() => navigator.serviceWorker.ready);
        await tab.waitForFunction(() => navigator.serviceWorker.controller);
        record.mosaicWorkerHash = await tab.evaluate(async (url) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', await (await fetch(new URL('service-worker.js', url), { cache: 'no-store' })).arrayBuffer()))].map((b) => b.toString(16).padStart(2, '0')).join(''), mosaic);
        const navigation = tab.waitForNavigation({ waitUntil: 'load' });
        await tab.evaluate((url) => {
          const form = document.createElement('form'); form.action = url; form.method = 'POST'; form.enctype = 'multipart/form-data';
          const input = document.createElement('input'); input.type = 'file'; input.name = 'shared_image';
          const transfer = new DataTransfer(); transfer.items.add(new File(['<svg xmlns="http://www.w3.org/2000/svg" width="240" height="160"><rect width="240" height="160" fill="#8dd5ff"/><circle cx="190" cy="35" r="19" fill="#ffe46b"/><path d="M0 160L80 50l80 110z" fill="#268259"/></svg>'], '写真-ภาพ.svg', { type: 'image/svg+xml' }));
          input.files = transfer.files; form.append(input); document.body.append(form); form.submit();
        }, mosaic);
        const response = await navigation;
        await tab.waitForFunction(() => document.getElementById('originalImage')?.naturalWidth === 240);
        record.mosaic = { status: response.status(), url: tab.url(), expectedWorkerHash: expectedMosaic, blockedModels, image: await tab.locator('#originalImage').evaluate((image) => ({ width: image.naturalWidth, height: image.naturalHeight })) };
        await tab.screenshot({ path: new URL('mosaic/live-shared-image-chrome.png', output).pathname, fullPage: true });
      } catch (error) { record.mosaicError = error.message; }
      finally { await shared.close(); }
    }
    await browser.close();
    browser = undefined;
  }
} finally {
  clearTimeout(deadline);
  await browser?.close();
  await writeFile(new URL('live-release-runtime.json', output), JSON.stringify(result, null, 2) + '\n');
}
if (result.engines.length !== 2 || result.engines.some((engine) => engine.visits.length !== 10 || engine.visits.some((visit) => visit.error || visit.fresh?.available !== 3 || visit.fresh?.noOptions !== 0 || visit.reload?.available !== 3 || visit.reload?.noOptions !== 0 || visit.errors.length) || engine.visits[0]?.selectedCells !== 3 || !engine.visits[0]?.picksPersisted || engine.eventsFirst?.available !== 3 || engine.eventsFirst?.noOptions !== 0 || !engine.eventsFirst.retainedDocument || engine.storageError || engine.mosaicError || (engine.engine === 'WebKit' && (!/12d/.test(engine.witness ?? '') || !engine.offline?.text || !engine.storage)) || (engine.storage && (!engine.storage.neighborCache || !engine.storage.retiredRemoved || !engine.storage.neighborLocal || engine.storage.workerHash !== expectedWorker)) || (engine.engine === 'Chrome' && (!engine.mosaic || engine.mosaic.status !== 200 || engine.mosaic.image.width !== 240 || engine.mosaic.image.height !== 160 || engine.mosaicWorkerHash !== expectedMosaic)))) process.exitCode = 1;
