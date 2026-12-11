import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { createServer as createHttpServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { createServer, type ViteDevServer } from 'vite';
import source from '../../reference/ant-design-carousel-arrow-renderer-reference.json' with { type: 'json' };
import type { renderCarouselArrowRenderer } from '../fixtures/carousel-arrow-renderer.server';
import { expect, test } from '../test';
import { observeCarouselArrowRenderer } from './carousel-arrow-renderer-driver';

const route = '/select-components-hydration.html';
const client = { type: 'module', url: '/carousel-arrow-renderer.client.ts' };
const { locale, timeZone, viewport } = source.reference;
test.use({ locale, timezoneId: timeZone, viewport });

/** Renders through the public package with a separate cache for strict hydration. */
async function serverMarkup() {
  const artifacts = new URL('../../../.upstream/artifacts/', import.meta.url);
  await mkdir(artifacts, { recursive: true });
  const cacheDir = await mkdtemp(fileURLToPath(new URL('carousel-arrow-ssr-', artifacts)));
  let server: ViteDevServer | undefined;

  try {
    server = await createServer({
      configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
      server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
      appType: 'custom', cacheDir
    });
    const entry = new URL('../fixtures/carousel-arrow-renderer.server.ts', import.meta.url);
    const fixture = await server.ssrLoadModule(fileURLToPath(entry));
    const render: typeof renderCarouselArrowRenderer = fixture.renderCarouselArrowRenderer;
    return render();
  }
  finally {
    await server?.close();
    await rm(cacheDir, { recursive: true, force: true });
  }
}

test('matches the source native arrows, grouped indexes, and finite navigation', async ({ page }) => {
  await page.goto(route);
  await page.addScriptTag(client);

  expect(await observeCarouselArrowRenderer(page)).toEqual(source.frames);
});

test('hydrates authored arrow nodes and keeps keyboard focus when navigation props change', async ({ page }) => {
  const markup = await serverMarkup();
  await page.goto(`${route}?hydrate`);
  const root = page.locator('#root');
  await root.evaluate((node, { head, body }) => {
    document.head.insertAdjacentHTML('beforeend', head);
    node.innerHTML = body;
  }, markup);
  const previous = root.getByRole('button', { name: 'Previous group' });
  const next = root.getByRole('link', { name: 'Next group' });
  const originalPrevious = await previous.elementHandle();
  const originalNext = await next.elementHandle();

  try {
    await next.focus();
    await page.addScriptTag(client);

    await expect(root).toHaveAttribute('data-hydrated', 'true');
    await expect(next).toBeFocused();
    expect(await next.evaluate((node, before) => node === before, originalNext)).toBe(true);
    expect(await previous.evaluate((node, before) => node === before, originalPrevious)).toBe(true);

    await page.keyboard.press('Enter');
    await expect(next).toHaveText('Advance 2 / 4');
    await expect(next).toHaveClass('slick-arrow slick-next slick-disabled');
    await expect(next).toBeFocused();
    expect(await next.evaluate((node, before) => node === before, originalNext)).toBe(true);
    const location = new URL(page.url());
    expect(location.hash).toBe('');

    await previous.press('Enter');
    await expect(next).toHaveText('Advance 0 / 4');
    await expect(previous).toBeFocused();
    expect(await previous.evaluate((node, before) => node === before, originalPrevious)).toBe(true);
    await expect(root.locator('[data-authored-clicks]')).toHaveText('0');
  }
  finally {
    await Promise.all([originalNext.dispose(), originalPrevious.dispose()]);
  }
});
