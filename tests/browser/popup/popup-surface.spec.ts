import { createServer as createHttpServer } from 'node:http';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer, type ViteDevServer } from 'vite';
import { expect, test } from '../test';
import reference from '../fixtures/ant-design-popup-surface-reference.json' with { type: 'json' };
import type { renderPopupSurface } from '../fixtures/popup-surface.server';
import registry from '../../porting-registry';
import {
  observeForcedSliderOverlay, observePopupSurface, observeSliderOverlay, observeSliderOverlayRequest,
  overlayProfiles, surfaceProfiles
} from './popup-surface-driver';

test.use({
  viewport: reference.reference.viewport,
  locale: reference.reference.locale,
  timezoneId: reference.reference.timeZone
});

test.beforeEach(() => {
  expect(reference.reference).toMatchObject({
    version: registry.upstream.version, revision: registry.upstream.revision, repeat: 2
  });
});

for (const profile of surfaceProfiles) {
  test(`${profile} replaces and restores only the authored root`, async ({ page }) => {
    await page.goto(`/select-components-hydration.html?profile=${profile}`);
    await page.addScriptTag({ type: 'module', url: '/popup-surface.client.ts' });

    const measured = await observePopupSurface(page, profile);

    expect(measured.snapshots).toEqual(reference.cases[profile].snapshots);
    // React's hidden class loses its scoped CSS when the override discards the scope class.
    expect(measured.paintedAfterClose).toEqual(profile === 'shared'
      ? [false, false, false, false] : []);
  });
}

for (const profile of overlayProfiles) {
  test(`${profile} uses the Slider overlay with the formatter's original precedence`, async ({ page }) => {
    await page.goto(`/select-components-hydration.html?profile=${profile}`);
    await page.addScriptTag({ type: 'module', url: '/popup-surface.client.ts' });

    expect(await observeSliderOverlay(page, profile)).toEqual(reference.cases[profile]);
  });
}

test('reports a Slider overlay request while a null formatter keeps it closed', async ({ page }) => {
  await page.goto('/select-components-hydration.html?profile=requests');
  await page.addScriptTag({ type: 'module', url: '/popup-surface.client.ts' });

  expect(await observeSliderOverlayRequest(page)).toEqual(reference.cases.requests);
});

test('keeps Slider overlay priority and cache rules in a force-rendered closed popup', async ({ page }) => {
  await page.goto('/select-components-hydration.html?profile=force-render');
  await page.addScriptTag({ type: 'module', url: '/popup-surface.client.ts' });

  expect(await observeForcedSliderOverlay(page)).toEqual(reference.cases['force-render']);
});

for (const profile of ['tooltip', 'pinned-range'] as const) {
  test(`${profile} preserves its trigger through hydration and live overrides`, async ({ page }) => {
    const cacheDir = await mkdtemp(join(tmpdir(), 'antd-popup-surface-'));
    let server: ViteDevServer | undefined;

    try {
      const config = new URL('../vite.config.ts', import.meta.url);
      server = await createServer({
        configFile: fileURLToPath(config),
        server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
        appType: 'custom',
        cacheDir
      });
      const fixture = new URL('../fixtures/popup-surface.server.ts', import.meta.url);
      const module = await server.ssrLoadModule(fileURLToPath(fixture));
      const render: typeof renderPopupSurface = module.renderPopupSurface;
      await page.goto(`/select-components-hydration.html?profile=${profile}&hydrate`);
      const root = page.locator('#root');
      await root.evaluate((node, { head, body }) => {
        document.head.insertAdjacentHTML('beforeend', head);
        node.innerHTML = body;
      }, render(profile));
      const trigger = profile === 'tooltip' ? page.locator('#popup-surface-trigger')
        : page.getByRole('slider').first();
      const original = await trigger.elementHandle();
      const outside = page.locator('#popup-surface-next');
      await outside.focus();
      await page.addScriptTag({ type: 'module', url: '/popup-surface.client.ts' });

      await expect(root).toHaveAttribute('data-hydrated', 'true');
      await expect(outside).toBeFocused();
      const measured = profile === 'tooltip' ? await observePopupSurface(page, profile)
        : await observeSliderOverlay(page, profile);
      expect(measured).toEqual(reference.cases[profile]);
      expect(await trigger.evaluate((node, before) => node === before, original)).toBe(true);
      await original.dispose();
    }
    finally {
      await server?.close();
      await rm(cacheDir, { force: true, recursive: true });
    }
  });
}
