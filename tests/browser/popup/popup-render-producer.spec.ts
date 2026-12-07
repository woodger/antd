import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { createServer as createHttpServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { createServer, type ViteDevServer } from 'vite';
import source from '../../reference/ant-design-popup-render-producer-reference.json' with { type: 'json' };
import type { renderPopupProducer } from '../fixtures/popup-render-producer.server';
import { observePopupProducer, popupProducerProfiles } from '../popup-render-producer-driver';
import { expect, test } from '../test';

const { locale, timeZone, viewport } = source.reference;
test.use({ locale, timezoneId: timeZone, viewport });

let cacheDir: string;
let server: ViteDevServer;

test.beforeAll(async () => {
  const artifacts = new URL('../../../.upstream/artifacts/', import.meta.url);
  await mkdir(artifacts, { recursive: true });
  cacheDir = await mkdtemp(fileURLToPath(new URL('popup-render-producer-ssr-', artifacts)));
  server = await createServer({
    configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
    server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
    appType: 'custom', cacheDir
  });
});

test.afterAll(async () => {
  await server?.close();
  if (cacheDir) await rm(cacheDir, { recursive: true, force: true });
});

for (const profile of popupProducerProfiles) {
  test(`${profile} hydrates its controls and matches computed popup actions in React`, async ({ page }) => {
    const reference = source.cases.find(item => item.profile === profile);
    if (!reference) {
      throw new Error(`Missing the React capture for ${profile}`);
    }

    const path = fileURLToPath(new URL('../fixtures/popup-render-producer.server.ts', import.meta.url));
    const fixture = await server.ssrLoadModule(path);
    const render: typeof renderPopupProducer = fixture.renderPopupProducer;
    const markup = render(profile);
    await page.goto(`/select-components-hydration.html?profile=${profile}`);
    const container = page.locator('#root');
    await container.evaluate((root, { body, head }) => {
      document.head.insertAdjacentHTML('beforeend', head);
      root.innerHTML = body;
    }, markup);
    const control = profile === 'dropdown' ? container.getByRole('button', { name: 'Open dropdown' })
      : profile === 'menu' ? container.getByRole('menuitem', { name: 'Branch', exact: true })
      : container.getByRole('tab', { name: 'Tab 1' });
    const original = await control.elementHandle();

    try {
      await control.focus();
      await page.addScriptTag({ type: 'module', url: '/popup-render-producer.client.ts' });

      await expect(container).toHaveAttribute('data-hydrated', 'true');
      await expect(control).toBeFocused();
      expect(await control.evaluate((node, before) => node === before, original)).toBe(true);
      expect(await observePopupProducer(page, profile)).toEqual(reference.frames);
    }
    finally {
      await original.dispose();
    }
  });
}
