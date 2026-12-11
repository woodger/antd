import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { createServer as createHttpServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { createServer, type ViteDevServer } from 'vite';
import source from '../../reference/ant-design-table-panel-render-producer-reference.json' with { type: 'json' };
import type { renderTablePanelProducer } from '../fixtures/table-panel-render-producer.server';
import { observeTablePanelProducer } from '../table-panel-render-producer-driver';
import { expect, test } from '../test';

const route = '/select-components-hydration.html';
const client = { type: 'module', url: '/table-panel-render-producer.client.ts' };
const { locale, timeZone, viewport } = source.reference;
test.use({ locale, timezoneId: timeZone, viewport });

for (const { profile, frames } of source.cases) {
  test(`matches computed Table panels with a ${profile} summary`, async ({ page }) => {
    await page.goto(`${route}?profile=${profile}`);
    await page.addScriptTag(client);
    if (profile !== 'inline') {
      await expect(page.locator('tfoot.ant-table-summary')).toHaveCSS('position', 'sticky');
    }

    expect(await observeTablePanelProducer(page)).toEqual(frames);
    await expect(page.locator('[data-ant-table-pin-summary]')).toHaveCount(0);
  });
}

/** Loads the built package using an independent Vite SSR cache. */
async function serverMarkup() {
  const artifacts = new URL('../../../.upstream/artifacts/', import.meta.url);
  await mkdir(artifacts, { recursive: true });
  const cacheDir = await mkdtemp(fileURLToPath(new URL('table-panel-render-ssr-', artifacts)));
  let server: ViteDevServer | undefined;
  try {
    server = await createServer({
      configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
      server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
      appType: 'custom', cacheDir
    });
    const entry = fileURLToPath(new URL('../fixtures/table-panel-render-producer.server.ts', import.meta.url));
    const fixture = await server.ssrLoadModule(entry);
    const render: typeof renderTablePanelProducer = fixture.renderTablePanelProducer;
    return render();
  }
  finally {
    await server?.close();
    await rm(cacheDir, { recursive: true, force: true });
  }
}

test('hydrates a computed fixed summary and preserves its editor when data changes', async ({ page }) => {
  const markup = await serverMarkup();
  await page.goto(`${route}?profile=bottom&hydrate`);
  const root = page.locator('#root');
  await root.evaluate((node, { body, head }) => {
    document.head.insertAdjacentHTML('beforeend', head);
    node.innerHTML = body;
  }, markup);
  const editor = root.getByRole('textbox', { name: 'Summary draft', exact: true });
  const original = await editor.elementHandle();

  try {
    await editor.fill('Draft before hydration');
    await editor.evaluate((field: HTMLInputElement) => field.setSelectionRange(2, 7));
    await page.addScriptTag(client);

    await expect(root).toHaveAttribute('data-hydrated', 'true');
    await expect(editor).toBeFocused();
    await root.getByRole('button', { name: 'Sort scores' }).dispatchEvent('click');

    await expect(root.locator('[data-summary-keys]')).toHaveAttribute('data-summary-keys', '18,17,16,15,14,13');
    await expect(editor).toBeFocused();
    await expect(editor).toHaveValue('Draft before hydration');
    expect(await editor.evaluate((node, before) => node === before, original)).toBe(true);
    expect(await editor.evaluate((field: HTMLInputElement) =>
      [field.selectionStart, field.selectionEnd])).toEqual([2, 7]);
  }
  finally {
    await original.dispose();
  }
});
