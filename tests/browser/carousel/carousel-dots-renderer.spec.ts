import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { createServer as createHttpServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { createServer, type ViteDevServer } from 'vite';
import source from '../../reference/ant-design-carousel-dots-renderer-reference.json' with { type: 'json' };
import type { renderCarouselDotsRenderer } from '../fixtures/carousel-dots-renderer.server';
import { expect, test } from '../test';
import { observeCarouselDotsRenderer } from './carousel-dots-renderer-driver';

const route = '/select-components-hydration.html';
const client = { type: 'module', url: '/carousel-dots-renderer.client.ts' };
const { locale, timeZone, viewport } = source.reference;
test.use({ locale, timezoneId: timeZone, viewport });

/** Renders the public package with an isolated Vite cache before strict hydration. */
async function serverMarkup() {
  const artifacts = new URL('../../../.upstream/artifacts/', import.meta.url);
  await mkdir(artifacts, { recursive: true });
  const cacheDir = await mkdtemp(fileURLToPath(new URL('carousel-dots-ssr-', artifacts)));
  let server: ViteDevServer | undefined;

  try {
    server = await createServer({
      configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
      server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
      appType: 'custom', cacheDir
    });
    const entry = new URL('../fixtures/carousel-dots-renderer.server.ts', import.meta.url);
    const fixture = await server.ssrLoadModule(fileURLToPath(entry));
    const render: typeof renderCarouselDotsRenderer = fixture.renderCarouselDotsRenderer;
    return render();
  }
  finally {
    await server?.close();
    await rm(cacheDir, { recursive: true, force: true });
  }
}

test('matches React dot order, active groups, form events, and autoplay with computed dots', async ({ page }) => {
  await page.goto(route);
  await page.addScriptTag(client);

  expect(await observeCarouselDotsRenderer(page)).toEqual(source.frames);
});

test('hydrates the selected dots and preserves the focused button when inserting a group', async ({ page }) => {
  const markup = await serverMarkup();
  await page.goto(`${route}?hydrate`);
  const root = page.locator('#root');
  await root.evaluate((node, { head, body }) => {
    document.head.insertAdjacentHTML('beforeend', head);
    node.innerHTML = body;
  }, markup);
  const list = root.getByRole('list', { name: 'Slide groups' });
  const button = list.getByRole('button', { name: 'Group 3' });
  const original = await button.elementHandle();

  try {
    await button.focus();
    await page.addScriptTag(client);

    await expect(root).toHaveAttribute('data-hydrated', 'true');
    await expect(button).toBeFocused();
    expect(await button.evaluate((node, before) => node === before, original)).toBe(true);

    await page.keyboard.press('Enter');
    await expect(list.locator('.slick-active')).toHaveText('Group 3');
    await expect(root.locator('[data-submissions]')).toHaveText('0');

    await root.getByRole('button', { name: 'Show all groups' }).dispatchEvent('click');
    await expect(list.getByRole('button')).toHaveText(['Group 3', 'Group 2', 'Group 1']);
    await expect(button).toBeFocused();
    expect(await button.evaluate((node, before) => node === before, original)).toBe(true);

    await page.keyboard.press('Tab');
    await expect(list.getByRole('button', { name: 'Group 2' })).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(list.locator('.slick-active')).toHaveText('Group 2');
    await expect(root.locator('[data-authored]')).toHaveText('0');
  }
  finally {
    await original.dispose();
  }
});
