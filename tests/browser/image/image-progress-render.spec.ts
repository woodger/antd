import { createServer as createHttpServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import reference from '../../reference/ant-design-image-progress-render-reference.json'
  with { type: 'json' };
import type { renderImageProgressFixture } from '../fixtures/image-progress-render.server';
import { expect, test } from '../test';
import { observeImageProgressRenderer, routeImageProgressSource } from './image-progress-render-driver';

const { viewport, locale, timeZone } = reference.reference;
test.use({ viewport, locale, timezoneId: timeZone });

/** Компилирует серверную страницу с той же сборкой, что и браузерный стенд. */
async function serverMarkup(cacheDir: string) {
  const server = await createServer({
    configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
    server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
    appType: 'custom', cacheDir
  });

  try {
    const entry = new URL('../fixtures/image-progress-render.server.ts', import.meta.url);
    const module = await server.ssrLoadModule(fileURLToPath(entry));
    const render: typeof renderImageProgressFixture = module.renderImageProgressFixture;
    return render();
  }
  finally {
    await server.close();
  }
}

test('Image matches the React progress renderer across rounding, rail replacement, and load', async ({ page }) => {
  const requested = await routeImageProgressSource(page);
  await page.goto('/select-components-hydration.html');
  await page.addScriptTag({ type: 'module', url: '/image-progress-render.client.ts' });

  expect(await observeImageProgressRenderer(page, requested)).toEqual(reference.frames);
});

test('Image hydrates computed progress and preserves its focused input', async ({ page }, testInfo) => {
  const requested = await routeImageProgressSource(page);
  const markup = await serverMarkup(testInfo.outputPath('ssr-cache'));
  await page.goto('/select-components-hydration.html?hydrate');
  const host = page.locator('#root');
  await host.evaluate((node, { body, head }) => {
    document.head.insertAdjacentHTML('beforeend', head);
    node.innerHTML = body;
  }, markup);

  const progress = host.getByRole('progressbar', { name: '33%' });
  const editor = progress.locator('[data-progress-editor]');
  const original = await editor.elementHandle();

  try {
    await editor.fill('Draft before hydration');
    await editor.evaluate((node: HTMLInputElement) => node.setSelectionRange(2, 7, 'backward'));
    await page.addScriptTag({ type: 'module', url: '/image-progress-render.client.ts' });

    await expect(host).toHaveAttribute('data-hydrated', 'true');
    await expect(editor).toHaveValue('Draft before hydration');
    await expect(editor).toBeFocused();
    expect(await editor.evaluate((node, before) => node === before, original)).toBe(true);
    const selection = await editor.evaluate((node: HTMLInputElement) =>
      [node.selectionStart, node.selectionEnd, node.selectionDirection]);
    expect(selection).toEqual([2, 7, 'backward']);
    expect(requested()).toBe(false);
  }
  finally {
    await original.dispose();
  }
});
