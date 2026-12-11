import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { createServer as createHttpServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { createServer, type ViteDevServer } from 'vite';
import source from '../../reference/ant-design-carousel-native-items-reference.json' with { type: 'json' };
import type { renderCarouselNativeItems } from '../fixtures/carousel-native-items.server';
import { expect, test } from '../test';
import { observeCarouselNativeItems } from './carousel-native-items-driver';

const route = '/select-components-hydration.html';
const client = { type: 'module', url: '/carousel-native-items.client.ts' };
const { locale, timeZone, viewport } = source.reference;
test.use({ locale, timezoneId: timeZone, viewport });

/** Renders the public package with an isolated cache before strict hydration. */
async function serverMarkup() {
  const artifacts = new URL('../../../.upstream/artifacts/', import.meta.url);
  await mkdir(artifacts, { recursive: true });
  const cacheDir = await mkdtemp(fileURLToPath(new URL('carousel-items-ssr-', artifacts)));
  let server: ViteDevServer | undefined;

  try {
    server = await createServer({
      configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
      server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
      appType: 'custom', cacheDir
    });
    const entry = new URL('../fixtures/carousel-native-items.server.ts', import.meta.url);
    const fixture = await server.ssrLoadModule(fileURLToPath(entry));
    const render: typeof renderCarouselNativeItems = fixture.renderCarouselNativeItems;
    return render();
  }
  finally {
    await server?.close();
    await rm(cacheDir, { recursive: true, force: true });
  }
}

test('matches native children, refs, and draft retention through the source responsive transitions', async ({ page }) => {
  await page.goto(route);
  await page.addScriptTag(client);

  expect(await observeCarouselNativeItems(page)).toEqual(source.frames);
});

test('hydrates original native controls and preserves values edited before the client attaches', async ({ page }) => {
  const markup = await serverMarkup();
  await page.goto(`${route}?hydrate`);
  const root = page.locator('#root');
  await root.evaluate((node, { head, body }) => {
    document.head.insertAdjacentHTML('beforeend', head);
    node.innerHTML = body;
  }, markup);
  const field = root.locator('.slick-slide[data-index="0"] input');
  const note = root.locator('.slick-slide[data-index="2"] textarea');
  const choice = root.locator('.slick-slide[data-index="2"] select');
  const original = await field.elementHandle();

  try {
    await expect(field).toHaveValue('Field seed');
    await expect(note).toHaveValue('\nNote seed');
    await expect(choice).toHaveValue('second');
    await expect(root.locator('.slick-slide[data-index="1"] svg')).toHaveAttribute('viewBox', '0 0 10 10');
    await note.evaluate(element => { (element as HTMLTextAreaElement).value = 'Early note'; });
    await choice.evaluate(element => { (element as HTMLSelectElement).value = 'first'; });
    await field.fill('Early field');
    await page.addScriptTag(client);

    await expect(root).toHaveAttribute('data-hydrated', 'true');
    await expect(field).toBeFocused();
    expect(await field.evaluate((node, before) => node === before, original)).toBe(true);
    await expect(field).toHaveValue('Early field');
    await expect(note).toHaveValue('Early note');
    await expect(choice).toHaveValue('first');

    await root.getByRole('button', { name: 'Update defaults' }).dispatchEvent('click');
    await expect(field).toHaveValue('Early field');
    await expect(note).toHaveValue('Early note');
    await expect(note).toHaveJSProperty('defaultValue', '\nNew note');
    await expect(field).toBeFocused();
    await root.getByRole('button', { name: 'Read field attachments' }).dispatchEvent('click');
    await expect(root.locator('[data-item-attachments]')).toHaveText(String(source.frames.grouped.attachments));
  }
  finally {
    await original.dispose();
  }
});
