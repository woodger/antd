import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { createServer as createHttpServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { createServer, type ViteDevServer } from 'vite';
import source from '../../reference/ant-design-calendar-render-producer-reference.json' with { type: 'json' };
import { calendarProducerClock, observeCalendarRenderProducer } from '../calendar-render-producer-driver';
import type { renderCalendarProducer } from '../fixtures/calendar-render-producer.server';
import { expect, test } from '../test';

const route = '/select-components-hydration.html';
const client = { type: 'module', url: '/calendar-render-producer.client.ts' };
const { locale, timeZone, viewport } = source.reference;
test.use({ locale, timezoneId: timeZone, viewport });

for (const { full, frames } of source.cases) {
  test(`matches the published Calendar with ${full ? 'full replacement' : 'added content'}`, async ({ page }) => {
    await page.clock.setFixedTime(calendarProducerClock);
    await page.goto(`${route}${full ? '?full' : ''}`);
    await page.addScriptTag(client);
    await expect(page.locator('#calendar-render-producer .ant-picker-calendar')).toBeVisible();

    expect(await observeCalendarRenderProducer(page, full)).toEqual(frames);
  });
}

/** Renders the built Calendar before the browser attaches its event handlers. */
async function serverMarkup() {
  const artifacts = new URL('../../../.upstream/artifacts/', import.meta.url);
  await mkdir(artifacts, { recursive: true });
  const cacheDir = await mkdtemp(fileURLToPath(new URL('calendar-render-ssr-', artifacts)));
  let server: ViteDevServer | undefined;
  try {
    server = await createServer({
      configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
      server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
      appType: 'custom', cacheDir
    });
    const entry = fileURLToPath(new URL('../fixtures/calendar-render-producer.server.ts', import.meta.url));
    const fixture = await server.ssrLoadModule(entry);
    const render: typeof renderCalendarProducer = fixture.renderCalendarProducer;
    return render();
  }
  finally {
    await server?.close();
    await rm(cacheDir, { recursive: true, force: true });
  }
}

test('hydrates produced Calendar cells with their original DOM and keyboard behavior', async ({ page }) => {
  const serverTime = new Date();
  await page.clock.setFixedTime(serverTime);
  const markup = await serverMarkup();
  await page.goto(`${route}?hydrate`);
  const root = page.locator('#root');
  await root.evaluate((node, { body, head }) => {
    document.head.insertAdjacentHTML('beforeend', head);
    node.innerHTML = body;
  }, markup);
  const cell = root.getByRole('gridcell', { name: '2025-02-22' });
  const marker = cell.locator('[data-produced-cell]');
  const original = await marker.elementHandle();

  try {
    await cell.focus();
    await page.addScriptTag(client);

    await expect(root).toHaveAttribute('data-hydrated', 'true');
    await expect(cell).toBeFocused();
    expect(await marker.evaluate((node, before) => node === before, original)).toBe(true);

    await cell.press('ArrowLeft');
    const next = root.getByRole('gridcell', { name: '2025-02-20' });
    await expect(next).toBeFocused();
    await next.press('Enter');
    await expect(next).toHaveAttribute('aria-selected', 'true');
    await expect(root.locator('[data-producer-events]')).toHaveText(JSON.stringify([
      'change:2025-02-20T14:30:00.123Z', 'select:2025-02-20T14:30:00.123Z:date'
    ]));
  }
  finally {
    await original.dispose();
  }
});
