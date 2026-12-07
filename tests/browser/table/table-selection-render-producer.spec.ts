import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { createServer as createHttpServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { createServer, type ViteDevServer } from 'vite';
import source from '../../reference/ant-design-table-selection-render-producer-reference.json' with { type: 'json' };
import type { renderSelectionProducer } from '../fixtures/table-selection-render-producer.server';
import { observeSelectionProducer, selectionProducerHeader, selectionProducerProfiles }
  from '../table-selection-render-producer-driver';
import { expect, test } from '../test';

const route = '/select-components-hydration.html';
const client = { type: 'module', url: '/table-selection-render-producer.client.ts' };
const { locale, timeZone, viewport } = source.reference;
test.use({ locale, timezoneId: timeZone, viewport });

for (const profile of selectionProducerProfiles) {
  test(`matches published selection renderers for ${profile}`, async ({ page }) => {
    const reference = source.cases.find(item => item.profile === profile);
    if (!reference) {
      throw new Error('Missing the reference selection profile ' + profile);
    }

    await page.goto(`${route}?profile=${profile}`);
    await page.addScriptTag(client);

    expect(await observeSelectionProducer(page, profile)).toEqual(reference.frames);
  });
}

/** Compiles the fixture through the built package and an independent SSR cache. */
async function serverMarkup() {
  const artifacts = new URL('../../../.upstream/artifacts/', import.meta.url);
  await mkdir(artifacts, { recursive: true });
  const cacheDir = await mkdtemp(fileURLToPath(new URL('table-selection-render-ssr-', artifacts)));
  let server: ViteDevServer | undefined;
  try {
    server = await createServer({
      configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
      server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
      appType: 'custom', cacheDir
    });
    const entry = fileURLToPath(new URL('../fixtures/table-selection-render-producer.server.ts', import.meta.url));
    const fixture = await server.ssrLoadModule(entry);
    const render: typeof renderSelectionProducer = fixture.renderSelectionProducer;
    return render();
  }
  finally {
    await server?.close();
    await rm(cacheDir, { recursive: true, force: true });
  }
}

test('hydrates the original inputs inside produced selection content', async ({ page }) => {
  const markup = await serverMarkup();
  await page.goto(`${route}?profile=virtual-tree&hydrate`);
  const root = page.locator('#root');
  await root.evaluate((node, { body, head }) => {
    document.head.insertAdjacentHTML('beforeend', head);
    node.innerHTML = body;
  }, markup);
  const row = root.getByRole('checkbox', { name: 'Choose leaf-a', exact: true });
  const header = root.getByRole('checkbox', { name: selectionProducerHeader, exact: true });
  const [originalRow, originalHeader] = await Promise.all([row.elementHandle(), header.elementHandle()]);

  try {
    await row.focus();
    await page.addScriptTag(client);

    await expect(root).toHaveAttribute('data-hydrated', 'true');
    await expect(row).toBeFocused();
    await row.press('Space');

    await expect(row).toBeFocused();
    await expect(row).toBeChecked();
    await expect(header).toHaveJSProperty('indeterminate', true);
    await expect(root.locator('[data-row-key="leaf-a"] [data-selection-producer]'))
      .toHaveText('Row leaf-a/0/1');
    expect(await row.evaluate((node, before) => node === before, originalRow)).toBe(true);
    expect(await header.evaluate((node, before) => node === before, originalHeader)).toBe(true);
  }
  finally {
    await Promise.all([originalRow.dispose(), originalHeader.dispose()]);
  }
});
