import { createServer as createHttpServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import type { renderTransferPagination } from '../fixtures/transfer-pagination.server';
import registry from '../../porting-registry';
import { expect, test } from '../test';
import reference from '../../reference/ant-design-transfer-pagination-reference.json'
  with { type: 'json' };
import { observeTransferPagination } from './transfer-pagination-driver';

const client = { type: 'module', url: '/transfer-pagination.client.ts' };
const { viewport, locale, timeZone } = reference.reference;
test.use({ viewport, locale, timezoneId: timeZone });

test('Transfer preserves page drafts and resolves pager slots per list', async ({ page }) => {
  expect(reference.reference).toMatchObject({
    version: registry.upstream.version, revision: registry.upstream.revision, repeat: 2
  });

  await page.goto('/select-components-hydration.html');
  await page.addScriptTag(client);

  const { frames, sizes, selection } = await observeTransferPagination(page);

  expect(selection).toBe(reference.selection);
  expect(frames).toEqual(reference.frames);
  expect(sizes).toEqual(reference.sizes);
});

/** Compiles the server entry against the same package without sharing the browser's Vite cache. */
async function serverMarkup(cacheDir: string) {
  const server = await createServer({
    configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
    server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
    appType: 'custom', cacheDir
  });

  try {
    const entry = new URL('../fixtures/transfer-pagination.server.ts', import.meta.url);
    const fixture = await server.ssrLoadModule(fileURLToPath(entry));
    const render: typeof renderTransferPagination = fixture.renderTransferPagination;
    return render();
  }
  finally {
    await server.close();
  }
}

test('Transfer hydrates the focused pager and keeps its sibling independent', async ({ page }, info) => {
  const markup = await serverMarkup(info.outputPath('ssr-cache'));
  await page.goto('/select-components-hydration.html');
  const root = page.locator('#root');
  await root.evaluate((target, { body, head }) => {
    document.head.insertAdjacentHTML('beforeend', head);
    target.innerHTML = body;
  }, markup);

  const editors = root.locator('.ant-pagination-simple-pager input');
  await expect(editors).toHaveCount(2);
  const source = editors.first();
  const original = await source.elementHandle();

  try {
    await source.focus();
    await page.addScriptTag(client);

    await expect(root).toHaveAttribute('data-hydrated', 'true');
    await expect(source).toBeFocused();
    expect(await source.evaluate((node, before) => node === before, original)).toBe(true);

    await source.press('ArrowDown');

    await expect(source).toHaveValue('2');
    await expect(editors.last()).toHaveValue('1');
    await expect(root.locator('.scope-small-2-36')).toHaveCount(1);
    await expect(root.locator('.scope-small-1-6')).toHaveCount(1);
  }
  finally {
    await original.dispose();
  }
});
