import { createServer as createHttpServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import reference from '../../reference/ant-design-image-preview-render-reference.json'
  with { type: 'json' };
import type { renderImagePreviewFixture } from '../fixtures/image-preview-render.server';
import { expect, test } from '../test';
import {
  observeGroupPreviewRenderer, observeSinglePreviewRenderer, routePreviewRendererImages
} from './image-preview-render-driver';

const { viewport, locale, timeZone } = reference.reference;
test.use({ viewport, locale, timezoneId: timeZone });

/** Компилирует SSR-страницу с той же сборкой, что браузерный тест. */
async function serverMarkup(cacheDir: string) {
  const server = await createServer({
    configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
    server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
    appType: 'custom', cacheDir
  });

  try {
    const entry = new URL('../fixtures/image-preview-render.server.ts', import.meta.url);
    const module = await server.ssrLoadModule(fileURLToPath(entry));
    const render: typeof renderImagePreviewFixture = module.renderImagePreviewFixture;
    return render();
  }
  finally {
    await server.close();
  }
}

test('Image loads the node returned by the preview renderer and its own fallback', async ({ page }) => {
  const requested = await routePreviewRendererImages(page);
  await page.goto('/select-components-hydration.html');
  await page.addScriptTag({ type: 'module', url: '/image-preview-render.client.ts' });

  expect(await observeSinglePreviewRenderer(page, requested)).toEqual(reference.single);
});

test('Image.PreviewGroup passes renderer context and retains the focused editor across navigation',
  async ({ page }, testInfo) => {
    const markup = await serverMarkup(testInfo.outputPath('ssr-cache'));
    await page.goto('/select-components-hydration.html?group&hydrate');
    const host = page.locator('#root');
    await host.evaluate((node, { body, head }) => {
      document.head.insertAdjacentHTML('beforeend', head);
      node.innerHTML = body;
    }, markup);

    const trigger = host.getByRole('button', { name: 'Open viewer' });
    const original = await trigger.elementHandle();
    await trigger.focus();

    try {
      await page.addScriptTag({ type: 'module', url: '/image-preview-render.client.ts' });
      await expect(host).toHaveAttribute('data-hydrated', 'true');
      await expect(trigger).toBeFocused();
      expect(await trigger.evaluate((node, before) => node === before, original)).toBe(true);

      expect(await observeGroupPreviewRenderer(page)).toEqual(reference.group);
      await expect(trigger).toBeFocused();
    }
    finally {
      await original.dispose();
    }
  });
