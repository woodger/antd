import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { createServer as createHttpServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { createServer, type ViteDevServer } from 'vite';
import reference from '../../reference/ant-design-picker-cell-producer-reference.json' with { type: 'json' };
import type { renderPickerCellProducer } from '../fixtures/picker-cell-producer.server';
import { observePickerCellProducer } from '../picker-cell-producer-driver';
import { pickerCellProducerClock, pickerCellProducerFamilies } from '../fixtures/picker-cell-producer-cases';
import { expect, test } from '../test';

const route = '/select-components-hydration.html';
const client = { type: 'module', url: '/picker-cell-producer.client.ts' };
const { locale, timeZone, viewport } = reference.reference;
test.use({ locale, timezoneId: timeZone, viewport, reducedMotion: 'reduce' });

for (const family of pickerCellProducerFamilies) {
  test(`matches the published cell content and selection for ${family}`, async ({ page }) => {
    const source = reference.cases.find(entry => entry.family === family);
    if (!source) {
      throw new Error('Missing published picker cell case ' + family);
    }

    await page.clock.setFixedTime(pickerCellProducerClock);
    await page.goto(`${route}?family=${family}`);
    await page.addScriptTag(client);
    await page.waitForFunction(() => typeof Reflect.get(window, 'readPickerCellProducer') === 'function');
    const { family: _family, ...expected } = source;
    expect(await observePickerCellProducer(page, family)).toEqual(expected);
  });
}

/** Renders the package fixture with a separate SSR cache. */
async function serverMarkup() {
  const artifacts = new URL('../../../.upstream/artifacts/', import.meta.url);
  await mkdir(artifacts, { recursive: true });
  const cacheDir = await mkdtemp(fileURLToPath(new URL('picker-cell-ssr-', artifacts)));
  let server: ViteDevServer | undefined;
  try {
    server = await createServer({
      configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
      server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
      appType: 'custom', cacheDir
    });
    const entry = fileURLToPath(new URL('../fixtures/picker-cell-producer.server.ts', import.meta.url));
    const fixture = await server.ssrLoadModule(entry);
    const render: typeof renderPickerCellProducer = fixture.renderPickerCellProducer;
    return render();
  }
  finally {
    await server?.close();
    await rm(cacheDir, { recursive: true, force: true });
  }
}

test('hydrates a wrapped cell and keeps its original keyboard navigation', async ({ page }) => {
  await page.clock.setFixedTime(pickerCellProducerClock);
  const markup = await serverMarkup();
  await page.goto(`${route}?family=date&hydrate`);
  const root = page.locator('#root');
  await root.evaluate((node, { body, head }) => {
    document.head.insertAdjacentHTML('beforeend', head);
    node.innerHTML = body;
  }, markup);
  const field = root.getByRole('combobox', { name: 'Produced cell picker' });
  const wrapped = page.locator('td[title="2025-02-22"]');
  const button = wrapped.getByRole('button', { name: '2025-02-22', includeHidden: true });
  const originals = await Promise.all([field.elementHandle(), button.elementHandle()]);
  await field.focus();

  try {
    await page.addScriptTag(client);

    await expect(root).toHaveAttribute('data-hydrated', 'true');
    await expect(button).toBeVisible();
    await expect(field).toBeFocused();
    expect(await field.evaluate((node, original) => node === original, originals[0])).toBe(true);
    expect(await button.evaluate((node, original) => node === original, originals[1])).toBe(true);
    await expect(wrapped.locator('[data-produced-cell]')).toHaveText('Cell');

    await button.focus();
    await button.press('ArrowRight');
    const next = page.getByRole('button', { name: '2025-02-23' });
    await expect(next).toBeFocused();
    await next.press('Enter');
    await expect(field).toHaveValue('2025-02-23');
  }
  finally {
    await Promise.all(originals.map(handle => handle.dispose()));
  }
});
