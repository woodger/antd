import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { createServer as createHttpServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { createServer, type ViteDevServer } from 'vite';
import source from '../../reference/ant-design-upload-renderer-producers-reference.json' with { type: 'json' };
import type { renderUploadRendererProducers } from '../fixtures/upload-renderer-producers.server';
import { expect, test } from '../test';
import { observeUploadRendererProducers } from './upload-renderer-producers-driver';

const route = '/select-components-hydration.html';
const client = { type: 'module', url: '/upload-renderer-producers.client.ts' };
const { locale, timeZone, viewport } = source.reference;
test.use({ locale, timezoneId: timeZone, viewport });

/** Renders the public package with a separate cache for strict hydration. */
async function serverMarkup() {
  const artifacts = new URL('../../../.upstream/artifacts/', import.meta.url);
  await mkdir(artifacts, { recursive: true });
  const cacheDir = await mkdtemp(fileURLToPath(new URL('upload-renderers-ssr-', artifacts)));
  let server: ViteDevServer | undefined;

  try {
    server = await createServer({
      configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
      server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
      appType: 'custom', cacheDir
    });
    const entry = new URL('../fixtures/upload-renderer-producers.server.ts', import.meta.url);
    const fixture = await server.ssrLoadModule(fileURLToPath(entry));
    const render: typeof renderUploadRendererProducers = fixture.renderUploadRendererProducers;
    return render();
  }
  finally {
    await server?.close();
    await rm(cacheDir, { recursive: true, force: true });
  }
}

test('matches the source renderer output and forwards authored click handlers after row actions', async ({ page }) => {
  await page.goto(route);
  await page.addScriptTag(client);

  expect(await observeUploadRendererProducers(page)).toEqual(source.frames);
});

test('hydrates the computed origin with its existing controls and keeps the keyed row', async ({ page }) => {
  const markup = await serverMarkup();
  await page.goto(`${route}?hydrate`);
  const root = page.locator('#root');
  await root.evaluate((node, { head, body }) => {
    document.head.insertAdjacentHTML('beforeend', head);
    node.innerHTML = body;
  }, markup);
  const ready = root.locator('.ant-upload-list-item-container', { hasText: 'Ready file' });
  const download = ready.getByRole('button', { name: 'Download' });
  const input = root.locator('input[type=file]');
  const originalDownload = await download.elementHandle();
  const originalInput = await input.elementHandle();

  try {
    await download.focus();
    await page.addScriptTag(client);

    await expect(root).toHaveAttribute('data-hydrated', 'true');
    await expect(download).toBeFocused();
    expect(await download.evaluate((node, before) => node === before, originalDownload)).toBe(true);
    expect(await input.evaluate((node, before) => node === before, originalInput)).toBe(true);

    await page.keyboard.press('Enter');
    const events = root.locator('[data-renderer-events]');
    await expect(events).toHaveText('["download:ready","graphic:download:BUTTON"]');

    await root.getByRole('button', { name: 'Update controlled files' }).dispatchEvent('click');
    await expect(ready.getByText('New image', { exact: true })).toBeAttached();
    await expect(ready.getByRole('button', { name: 'Remove' })).toBeDisabled();
    expect(await download.evaluate((node, before) => node === before, originalDownload)).toBe(true);
    expect(await input.evaluate((node, before) => node === before, originalInput)).toBe(true);

    await download.press('Enter');
    await expect(events).toHaveText(JSON.stringify([
      'download:ready', 'graphic:download:BUTTON', 'download:ready', 'graphic:download:BUTTON'
    ]));
  }
  finally {
    await Promise.all([originalDownload.dispose(), originalInput.dispose()]);
  }
});
