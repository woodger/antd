import { createServer as createHttpServer } from 'node:http';
import { mkdtemp, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { createServer, type ViteDevServer } from 'vite';
import reference from '../fixtures/ant-design-popup-alignment-class-reference.json' with { type: 'json' };
import type { renderPopupAlignmentClass } from '../fixtures/popup-alignment-class.server';
import { expect, test } from '../test';
import registry from '../../porting-registry';
import { alignmentClassProfiles, observeAlignmentClass } from './popup-alignment-class-driver';

test.use({
  viewport: reference.reference.viewport,
  locale: reference.reference.locale,
  timezoneId: reference.reference.timeZone,
  reducedMotion: 'reduce'
});

for (const profile of alignmentClassProfiles) {
  test(`${profile} resolves popup classes from the Ant Design alignment`, async ({ page }) => {
    expect(reference.reference).toMatchObject({
      version: registry.upstream.version,
      revision: registry.upstream.revision,
      repeat: 2
    });
    await page.goto(`/select-components-hydration.html?profile=${profile}`);
    await page.addScriptTag({ type: 'module', url: '/popup-alignment-class.client.ts' });

    expect(await observeAlignmentClass(page, profile)).toEqual(reference.cases[profile]);
  });
}

test('hydrates the initial alignment class and reuses the popup during realignment', async ({ page }) => {
  const artifacts = new URL('../../../.upstream/artifacts/', import.meta.url);
  const cacheDir = await mkdtemp(fileURLToPath(new URL('popup-alignment-class-hydration-', artifacts)));
  let server: ViteDevServer | undefined;

  try {
    server = await createServer({
      configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
      server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
      appType: 'custom',
      cacheDir
    });
    const path = fileURLToPath(new URL('../fixtures/popup-alignment-class.server.ts', import.meta.url));
    const module = await server.ssrLoadModule(path);
    const render: typeof renderPopupAlignmentClass = module.renderPopupAlignmentClass;

    await page.goto('/select-components-hydration.html?profile=tooltip-custom&hydrate');
    const root = page.locator('#root');
    await root.evaluate((node, { head, body }) => {
      document.head.insertAdjacentHTML('beforeend', head);
      node.innerHTML = body;
    }, render('tooltip-custom'));
    const trigger = root.getByRole('button', { name: 'Alignment trigger' });
    const popup = page.locator('.probe-align-panel');
    const original = await popup.elementHandle();
    await trigger.focus();
    await page.addScriptTag({ type: 'module', url: '/popup-alignment-class.client.ts' });

    await expect(root).toHaveAttribute('data-hydrated', 'true');
    await expect(trigger).toBeFocused();
    expect(await observeAlignmentClass(page, 'tooltip-custom')).toEqual(reference.cases['tooltip-custom']);
    expect(await popup.evaluate((node, first) => node === first, original)).toBe(true);
    await original.dispose();
  }
  finally {
    await server?.close();
    await rm(cacheDir, { recursive: true });
  }
});
