import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { createServer as createHttpServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { createServer, type ViteDevServer } from 'vite';
import source from '../../reference/ant-design-pagination-producers-reference.json' with { type: 'json' };
import type { renderPaginationProducers } from '../fixtures/pagination-producers.server';
import { expect, test } from '../test';
import { observePaginationProducers } from './pagination-producers-driver';

const route = '/select-components-hydration.html';
const client = { type: 'module', url: '/pagination-producers.client.ts' };
const { locale, timeZone, viewport } = source.reference;
test.use({ locale, timezoneId: timeZone, viewport });

/** Renders the built package without sharing a Vite cache or watcher with the browser server. */
async function serverMarkup() {
  const artifacts = new URL('../../../.upstream/artifacts/', import.meta.url);
  await mkdir(artifacts, { recursive: true });
  const cacheDir = await mkdtemp(fileURLToPath(new URL('pagination-producers-ssr-', artifacts)));
  let server: ViteDevServer | undefined;
  try {
    server = await createServer({
      configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
      server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
      appType: 'custom', cacheDir
    });
    const entry = new URL('../fixtures/pagination-producers.server.ts', import.meta.url);
    const fixture = await server.ssrLoadModule(fileURLToPath(entry));
    const render: typeof renderPaginationProducers = fixture.renderPaginationProducers;
    return render();
  }
  finally {
    await server?.close();
    await rm(cacheDir, { recursive: true, force: true });
  }
}

test('hydrates the original page and matches React item, total and size outputs', async ({ page }) => {
  const markup = await serverMarkup();
  await page.goto(`${route}?hydrate`);
  const container = page.locator('#root');
  await container.evaluate((root, { head, body }) => {
    document.head.insertAdjacentHTML('beforeend', head);
    root.innerHTML = body;
  }, markup);
  const active = container.locator('#producer-primary [aria-current="page"]');
  const original = await active.elementHandle();

  try {
    await active.focus();
    await page.addScriptTag(client);

    await expect(container).toHaveAttribute('data-hydrated', 'true');
    await expect(active).toBeFocused();
    expect(await active.evaluate((node, before) => node === before, original)).toBe(true);
    expect(await observePaginationProducers(page)).toEqual(source.frames);
  }
  finally {
    await original.dispose();
  }
});

test('uses native keyboard activation and disabled controls with computed content', async ({ page }) => {
  await page.goto(route);
  await page.addScriptTag(client);
  const primary = page.locator('#producer-primary');
  const events = page.locator('[data-pager-events]');
  await page.getByRole('button', { name: 'Trim left', exact: true }).click();
  const custom = primary.locator('[data-produced-next]');
  const jump = primary.locator('.ant-pagination-jump-next button');
  const size = primary.locator('[data-produced-size]');

  await page.getByRole('button', { name: 'Toggle disabled', exact: true }).click();

  await expect(custom).toBeDisabled();
  await expect(jump).toBeDisabled();
  await expect(size).toBeDisabled();
  await expect(events).toHaveText('[]');

  await page.getByRole('button', { name: 'Toggle disabled', exact: true }).click();
  await custom.press('Enter');

  await expect(primary.locator('[aria-current="page"]')).toBeFocused();
  await expect(primary.locator('[aria-current="page"]')).toHaveText('7');
  await expect(events).toHaveText(JSON.stringify([['primary', 7, 10]]));

  await jump.press('Space');

  await expect(primary.locator('[aria-current="page"]')).toHaveText('12');
  await expect(events).toHaveText(JSON.stringify([['primary', 7, 10], ['primary', 12, 10]]));
});
