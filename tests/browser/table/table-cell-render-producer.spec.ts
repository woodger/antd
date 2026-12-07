import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { createServer as createHttpServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { createServer, type ViteDevServer } from 'vite';
import source from '../../reference/ant-design-table-cell-render-producer-reference.json' with { type: 'json' };
import type { renderTableCellProducer } from '../fixtures/table-cell-render-producer.server';
import { observeTableCellProducer } from '../table-cell-render-producer-driver';
import { expect, test } from '../test';

const route = '/select-components-hydration.html';
const client = { type: 'module', url: '/table-cell-render-producer.client.ts' };
const { locale, timeZone, viewport } = source.reference;
test.use({ locale, timezoneId: timeZone, viewport });

for (const { virtual, frames } of source.cases) {
  test(`matches computed cells and indices in ${virtual ? 'virtual' : 'ordinary'} Table`, async ({ page }) => {
    await page.goto(`${route}${virtual ? '?virtual' : ''}`);
    await page.addScriptTag(client);

    expect(await observeTableCellProducer(page)).toEqual(frames);
  });
}

/** Compiles the fixture through the freshly built package in an independent Vite cache. */
async function serverMarkup() {
  const artifacts = new URL('../../../.upstream/artifacts/', import.meta.url);
  await mkdir(artifacts, { recursive: true });
  const cacheDir = await mkdtemp(fileURLToPath(new URL('table-cell-render-ssr-', artifacts)));
  let server: ViteDevServer | undefined;
  try {
    server = await createServer({
      configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
      server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
      appType: 'custom', cacheDir
    });
    const entry = fileURLToPath(new URL('../fixtures/table-cell-render-producer.server.ts', import.meta.url));
    const fixture = await server.ssrLoadModule(entry);
    const render: typeof renderTableCellProducer = fixture.renderTableCellProducer;
    return render();
  }
  finally {
    await server?.close();
    await rm(cacheDir, { recursive: true, force: true });
  }
}

test('hydrates the produced cell and keeps its editor during a format change', async ({ page }) => {
  const html = await serverMarkup();
  await page.goto(`${route}?virtual&hydrate`);
  const root = page.locator('#root');
  await root.evaluate((node, { body, head }) => {
    document.head.insertAdjacentHTML('beforeend', head);
    node.innerHTML = body;
  }, html);
  const cell = root.locator('[data-row-key="blank"] [data-producer-column="score"]');
  const editor = cell.getByRole('textbox', { name: 'Score draft' });
  const original = await editor.elementHandle();

  try {
    await editor.fill('Draft before hydration');
    await editor.evaluate((input: HTMLInputElement) => input.setSelectionRange(2, 7));
    await page.addScriptTag(client);

    await expect(root).toHaveAttribute('data-hydrated', 'true');
    await expect(editor).toBeFocused();
    await expect(cell).toHaveText('Null/0');
    await root.getByRole('button', { name: 'Change cell format' }).dispatchEvent('click');

    await expect(cell).toHaveText('Null/0/updated');
    await expect(editor).toBeFocused();
    await expect(editor).toHaveValue('Draft before hydration');
    expect(await editor.evaluate((node, before) => node === before, original)).toBe(true);
    expect(await editor.evaluate((input: HTMLInputElement) =>
      [input.selectionStart, input.selectionEnd])).toEqual([2, 7]);
  }
  finally {
    await original.dispose();
  }
});
