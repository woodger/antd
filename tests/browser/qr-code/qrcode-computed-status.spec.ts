import { createServer as createHttpServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import registry from '../../porting-registry';
import reference from '../../reference/ant-design-qrcode-computed-status-reference.json'
  with { type: 'json' };
import type { renderComputedQRStatus } from '../fixtures/qrcode-computed-status.server';
import { expect, test } from '../test';
import { observeComputedQRStatus, qrDrawingTypes, qrStatusLocale } from './qrcode-computed-status-driver';

const { viewport, locale, timeZone } = reference.reference;
test.use({ viewport, locale, timezoneId: timeZone });

/** Renders both fixtures in a DOM-free Vite graph using the package build. */
async function serverMarkup(cacheDir: string) {
  const server = await createServer({
    configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
    server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
    appType: 'custom', cacheDir
  });

  try {
    const entry = fileURLToPath(new URL('../fixtures/qrcode-computed-status.server.ts', import.meta.url));
    const fixture = await server.ssrLoadModule(entry);
    const render: typeof renderComputedQRStatus = fixture.renderComputedQRStatus;
    return { canvas: render('canvas'), svg: render('svg') };
  }
  finally {
    await server.close();
  }
}

test('QRCode hydrates computed covers and retains their drawing and focused refresh action', async ({ page }, testInfo) => {
  expect(reference.reference).toMatchObject({
    version: registry.upstream.version,
    revision: registry.upstream.revision,
    archiveSha256: registry.upstream.archiveSha256,
    repeat: 2
  });
  const frames = await serverMarkup(testInfo.outputPath('ssr-cache'));

  for (const type of qrDrawingTypes) {
    await test.step(type, async () => {
      await page.goto(`/select-components-hydration.html?type=${type}`);
      const root = page.locator('#root');
      await root.evaluate((node, { head, body }) => {
        document.head.insertAdjacentHTML('beforeend', head);
        node.innerHTML = body;
      }, frames[type]);

      const drawing = page.locator('#computed-qr').locator(type);
      const refresh = page.getByRole('button', { name: qrStatusLocale.initial.refresh, exact: true });
      const serverDrawing = await drawing.elementHandle();
      const serverButton = await refresh.elementHandle();
      await refresh.focus();

      try {
        await page.addScriptTag({ type: 'module', url: '/qrcode-computed-status.client.ts' });
        await expect(root).toHaveAttribute('data-hydrated', 'true');
        await expect(refresh).toBeFocused();
        expect(await refresh.evaluate((node, original) => node === original, serverButton)).toBe(true);
        expect(await drawing.evaluate((node, original) => node === original, serverDrawing)).toBe(true);

        expect(await observeComputedQRStatus(page, type)).toEqual(reference.browser[type]);
      }
      finally {
        await serverButton?.dispose();
        await serverDrawing?.dispose();
      }
    });
  }
});
