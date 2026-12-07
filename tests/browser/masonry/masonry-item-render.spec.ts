import { createServer as createHttpServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import reference from '../../reference/ant-design-masonry-item-render-reference.json'
  with { type: 'json' };
import type { renderMasonryItemFixture } from '../fixtures/masonry-item-render.server';
import { expect, test } from '../test';
import { observeMasonryItemRenderer } from './masonry-item-render-driver';

const { viewport, locale, timeZone } = reference.reference;
test.use({ viewport, locale, timezoneId: timeZone });

/** Компилирует серверную страницу через Vite против собранного публичного пакета. */
async function serverMarkup(cacheDir: string) {
  const server = await createServer({
    configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
    server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
    appType: 'custom', cacheDir
  });

  try {
    const url = new URL('../fixtures/masonry-item-render.server.ts', import.meta.url);
    const fixture = await server.ssrLoadModule(fileURLToPath(url));
    const render: typeof renderMasonryItemFixture = fixture.renderMasonryItemFixture;
    return render();
  }
  finally {
    await server.close();
  }
}

test('Masonry computes cell content with the source keys, columns, and callback order', async ({ page }) => {
  await page.goto('/select-components-hydration.html');
  await page.addScriptTag({ type: 'module', url: '/masonry-item-render.client.ts' });

  expect(await observeMasonryItemRenderer(page)).toEqual(reference.browser);
});

test('Masonry hydrates an empty root and measures computed items after mount', async ({ page }, testInfo) => {
  const markup = await serverMarkup(testInfo.outputPath('ssr-cache'));
  await page.goto('/select-components-hydration.html?hydrate');
  const host = page.locator('#root');
  await host.evaluate((target, { body, head }) => {
    document.head.insertAdjacentHTML('beforeend', head);
    target.innerHTML = body;
  }, markup);

  const root = host.locator('.ant-masonry');
  const outside = host.getByRole('button', { name: 'Grow rendered cell' });
  await expect(root).toHaveCSS('height', '0px');
  await expect(root.locator('.ant-masonry-item')).toHaveCount(0);
  const original = await root.elementHandle();
  await outside.focus();

  try {
    await page.addScriptTag({ type: 'module', url: '/masonry-item-render.client.ts' });
    await expect(host).toHaveAttribute('data-hydrated', 'true');
    await expect(root.locator('[data-render-editor]')).toBeVisible();
    await expect(outside).toBeFocused();
    expect(await root.evaluate((node, before) => node === before, original)).toBe(true);

    expect(await observeMasonryItemRenderer(page)).toEqual(reference.browser);
  }
  finally {
    await original.dispose();
  }
});
