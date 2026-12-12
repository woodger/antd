import { createServer as createHttpServer } from 'node:http';
import { mkdtemp, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { createServer, type ViteDevServer } from 'vite';
import reference from '../fixtures/ant-design-popup-content-cache-reference.json' with { type: 'json' };
import type { renderPopupContentCache } from '../fixtures/popup-content-cache.server';
import { expect, test } from '../test';
import { observePopupContentCache, popupCacheCases } from './popup-content-cache-driver';

test.use({
  viewport: reference.reference.viewport,
  locale: reference.reference.locale,
  timezoneId: reference.reference.timeZone,
  reducedMotion: 'reduce'
});

for (const profile of popupCacheCases.filter(entry => entry.lifecycle === 'forced')) {
  test(`hydrates a hidden prepared popup for ${profile.widget}`, async ({ page }) => {
    const artifacts = new URL('../../../.upstream/artifacts/', import.meta.url);
    const cacheDir = await mkdtemp(fileURLToPath(new URL('popup-cache-hydration-', artifacts)));
    let server: ViteDevServer | undefined;

    try {
      server = await createServer({
        configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
        server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
        appType: 'custom',
        cacheDir
      });
      const path = fileURLToPath(new URL('../fixtures/popup-content-cache.server.ts', import.meta.url));
      const fixture = await server.ssrLoadModule(path);
      const render: typeof renderPopupContentCache = fixture.renderPopupContentCache;
      const markup = render(profile);

      await page.goto(`/select-components-hydration.html?profile=${profile.id}&hydrate`);
      const root = page.locator('#root');
      await root.evaluate((node, { body, head }) => {
        document.head.insertAdjacentHTML('beforeend', head);
        node.innerHTML = body;
      }, markup);
      const trigger = profile.widget === 'tabs' ? root.getByRole('tab').first()
        : root.getByRole('button', { name: 'Dropdown', exact: true });
      // Hold the server trigger across hydration to check focus and node identity.
      async function checkHydratedTrigger() {
        const original = await trigger.elementHandle();

        try {
          await trigger.focus();
          await page.addScriptTag({ type: 'module', url: '/popup-content-cache.client.ts' });

          await expect(root).toHaveAttribute('data-hydrated', 'true');
          await expect(trigger).toBeFocused();
          expect(await trigger.evaluate((node, before) => node === before, original)).toBe(true);
          expect(await observePopupContentCache(page, profile)).toEqual(reference.cases[profile.id]);
        }
        finally {
          await original.dispose();
        }
      }

      await checkHydratedTrigger();
    }
    finally {
      await server?.close();
      await rm(cacheDir, { recursive: true });
    }
  });
}
