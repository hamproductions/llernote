const { chromium, webkit } = await import(process.env.PLAYWRIGHT_MODULE ?? 'playwright');
import { createServer } from 'node:http';
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import { statfsSync } from 'node:fs';
import { extname, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const root = process.cwd();
const directory = resolve(root, 'dist/client');
const output = new URL('./qa-results/', pathToFileURL(root + '/'));
await mkdir(output, { recursive: true });
const label = process.env.LL_RECOVERY_LABEL ?? 'recovery';
const targets = { songs: /song-info[^/]*\.json$/, setlists: /performance-setlists[^/]*\.json$/, worker: /derived-data[^/]*\.js$/ };
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2' };
let failure;
const server = createServer(async (request, response) => {
  const path = new URL(request.url, 'http://localhost').pathname;
  if (failure && targets[failure.target].test(path)) {
    const active = failure;
    active.blocked.push(path);
    active.seen?.();
    if (active.kind === 'stall') await new Promise((done) => active.release.push(done));
    if (active.kind === 'network') return response.destroy();
    response.writeHead(503, { 'content-type': 'application/json', 'cache-control': 'no-store' });
    return response.end(active.target === 'setlists' ? '{}' : '[]');
  }
  if (!path.startsWith('/llernote/')) { response.writeHead(404); return response.end(); }
  let file = resolve(directory, decodeURIComponent(path.slice('/llernote/'.length)) || 'index.html');
  if (!file.startsWith(directory + '/')) { response.writeHead(403); return response.end(); }
  try {
    if ((await stat(file)).isDirectory()) file = resolve(file, 'index.html');
    const body = await readFile(file);
    response.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store' });
    response.end(body);
  } catch {
    response.writeHead(404, { 'content-type': 'text/html' });
    response.end(await readFile(resolve(directory, '404.html')));
  }
});
await new Promise((done) => server.listen(0, '127.0.0.1', done));
const base = `http://127.0.0.1:${server.address().port}/llernote/`;
const result = { at: new Date().toISOString(), base, engines: [] };
let browser;
const deadline = setTimeout(() => { void browser?.close(); }, 8 * 60 * 1000);
const navigate = async (page, name) => {
  const menu = page.getByRole('dialog', { name: 'Menu', exact: true });
  if (!(await menu.isVisible())) await page.getByRole('button', { name: 'Menu', exact: true }).click();
  await menu.getByRole('link', { name, exact: true }).click();
  await page.waitForURL(new RegExp('/' + name.toLowerCase() + '/?$'));
  await menu.waitFor({ state: 'hidden' });
};
try {
  for (const engine of (process.env.LL_RECOVERY_ENGINES ?? 'WebKit,Chromium').split(',')) {
    browser = engine === 'WebKit' ? await webkit.launch({ headless: true }) : await chromium.launch({ headless: true, args: ['--use-mock-keychain', '--password-store=basic', '--mute-audio'] });
    const record = { engine, version: browser.version(), cases: [] };
    result.engines.push(record);
    const scenarios = process.env.LL_RECOVERY_REVIEW === '1'
      ? [['songs', 'pending-online'], ['worker', 'online'], ['songs', 'palette']]
      : [['songs', 'navigate'], ['setlists', 'navigate'], ['songs', 'online'], ['setlists', 'online'], ['songs', 'pending-online'], ['setlists', 'pending-online'], ['worker', 'online'], ['songs', 'palette']];
    for (const [target, mechanism] of scenarios) {
      const disk = statfsSync(root);
      if (process.env.CI !== 'true' && disk.bavail * disk.bsize < 10 * 2 ** 30) throw new Error('Disk fell below the 10 GiB minimum');
      failure = { target, kind: mechanism === 'pending-online' ? 'stall' : mechanism === 'navigate' ? 'network' : 'http', blocked: [], release: [] };
      const active = failure;
      const blocked = new Promise((done) => { active.seen = done; });
      const context = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'en-US', colorScheme: 'light' });
      context.setDefaultTimeout(12000);
      await context.route(/googletagmanager|google-analytics|error-tracking|sentry\.io|personal\.ham-san\.net|youtube/, (route) => route.abort());
      await context.addInitScript(() => { localStorage.setItem('i18nextLng', 'en'); window.qaOnlineEvents = 0; window.addEventListener('online', () => window.qaOnlineEvents++); });
      const page = await context.newPage();
      const item = { target, mechanism, errors: [] };
      record.cases.push(item);
      page.on('pageerror', (error) => item.errors.push(error.message));
      try {
        await page.goto(new URL(mechanism === 'palette' ? '' : 'songs', base).href, { waitUntil: 'domcontentloaded' });
        await page.locator('main').waitFor();
        if (mechanism === 'palette') await page.waitForLoadState('networkidle');
        if (mechanism === 'palette') {
          await page.keyboard.press('Meta+k');
          await page.getByRole('combobox', { name: 'Search', exact: true }).fill('Snow halation');
        } else {
          await page.getByRole('searchbox').fill('Snow halation');
        }
        const blockDeadline = setTimeout(() => active.seen?.(), 10000);
        await blocked;
        clearTimeout(blockDeadline);
        if (!active.blocked.length) throw new Error('The intended failure request was not observed');
        if (mechanism !== 'pending-online') await page.waitForTimeout(500);
        item.initial = await page.locator('main').innerText();
        await page.evaluate(() => { window.qaMarker = 'retained'; });
        if (mechanism === 'palette') {
          item.initialOptions = await page.getByRole('option').count();
          await page.keyboard.press('Escape');
          await page.getByRole('combobox', { name: 'Search', exact: true }).waitFor({ state: 'hidden' });
          failure = undefined;
          await page.keyboard.press('Meta+k');
          await page.getByRole('combobox', { name: 'Search', exact: true }).fill('Snow halation');
          await page.getByRole('option').first().waitFor();
          item.recovered = (await page.getByRole('option').allInnerTexts()).some((text) => text.includes('Snow halation'));
        } else {
          if (mechanism === 'navigate') {
            failure = undefined;
            await navigate(page, 'Events');
            await navigate(page, 'Songs');
            await page.getByRole('searchbox').fill('Snow halation');
          } else {
            await context.setOffline(true);
            if (mechanism !== 'pending-online') failure = undefined;
            await context.setOffline(false);
            await page.waitForFunction(() => window.qaOnlineEvents > 0);
            failure = undefined;
            for (const release of active.release) release();
          }
          await page.getByText('Snow halation', { exact: true }).first().waitFor();
          await page.getByRole('searchbox').fill('Snow halation');
          await page.waitForFunction(() => document.querySelector('main')?.textContent?.includes('1 song'));
          item.recovered = true;
        }
        item.retainedDocument = await page.evaluate(() => window.qaMarker === 'retained');
        item.onlineEvents = await page.evaluate(() => window.qaOnlineEvents);
        item.final = await page.locator('main').innerText();
        await page.screenshot({ path: new URL(`${label}-${engine.toLowerCase()}-${target}-${mechanism}.png`, output).pathname, fullPage: true });
      } catch (error) {
        item.error = error.message;
        await page.screenshot({ path: new URL([label, engine.toLowerCase(), target, mechanism, 'failed.png'].join('-'), output).pathname, fullPage: true }).catch(() => {});
        item.onlineEvents = await page.evaluate(() => window.qaOnlineEvents).catch(() => null);
      } finally {
        item.blocked = active.blocked;
        failure = undefined;
        for (const release of active.release) release();
        await context.close();
      }
      console.log(JSON.stringify(item));
    }
    await browser.close();
    browser = undefined;
  }
} finally {
  clearTimeout(deadline);
  await browser?.close();
  server.close();
  await writeFile(new URL(`${label}-runtime.json`, output), JSON.stringify(result, null, 2) + '\n');
}
if (result.engines.some((engine) => engine.cases.some((item) => !item.recovered || !item.retainedDocument || !item.blocked.length))) process.exitCode = 1;
