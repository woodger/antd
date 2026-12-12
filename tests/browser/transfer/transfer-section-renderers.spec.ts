import { createServer as createHttpServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import type { renderTransferSectionRenderers } from '../fixtures/transfer-section-renderers.server';
import { expect, test } from '../test';
import reference from '../../reference/ant-design-transfer-section-renderers-reference.json'
  with { type: 'json' };
import {
  observeTransferData, observeTransferSectionRenderers, transferSectionProfiles,
  type TransferSectionProfile
} from './transfer-section-renderers-driver';

const { viewport, locale, timeZone } = reference.reference;
test.use({ viewport, locale, timezoneId: timeZone });

/** Рендерит фикстуру серверным компилятором Vite против того же публичного пакета. */
async function serverMarkup(profile: TransferSectionProfile, cacheDir: string) {
  const server = await createServer({
    configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
    server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
    appType: 'custom', cacheDir
  });

  try {
    const fixtureUrl = new URL('../fixtures/transfer-section-renderers.server.ts', import.meta.url);
    const path = fileURLToPath(fixtureUrl);
    const fixture = await server.ssrLoadModule(path);
    const render: typeof renderTransferSectionRenderers = fixture.renderTransferSectionRenderers;
    return render(profile);
  }
  finally {
    await server.close();
  }
}

for (const profile of transferSectionProfiles) {
  const sample = reference.browser.find(entry => entry.profile === profile);
  if (!sample) {
    throw new Error(`Missing React Transfer renderer browser reference for ${profile}`);
  }

  test(`Transfer section renderers update content and fallback in ${profile}`, async ({ page }) => {
    await page.goto(`/select-components-hydration.html?case=${profile}`);
    await page.addScriptTag({ type: 'module', url: '/transfer-section-renderers.client.ts' });

    const comparison = await observeTransferSectionRenderers(page, profile);
    expect(comparison).toEqual({ frames: sample.frames, sameEditor: sample.sameEditor });
  });

  test(`Transfer hydrates the authored body and footer in ${profile}`, async ({ page }, testInfo) => {
    const markup = await serverMarkup(profile, testInfo.outputPath('ssr-cache'));
    await page.goto(`/select-components-hydration.html?case=${profile}&hydrate`);
    await page.locator('#root').evaluate((target, { body, head }) => {
      document.head.insertAdjacentHTML('beforeend', head);
      target.innerHTML = body;
    }, markup);

    const root = page.locator('#root');
    const search = root.getByPlaceholder('Find records').first();
    const authored = root.locator('.ant-transfer-list-footer, [data-use-list-selection]');
    await expect(authored).toHaveCount(profile === 'rtl' ? 4 : 2);
    const originals = await authored.elementHandles();
    await search.focus();

    try {
      await page.addScriptTag({ type: 'module', url: '/transfer-section-renderers.client.ts' });
      await expect(root).toHaveAttribute('data-hydrated', 'true');
      await expect(search).toBeFocused();

      const sameContent = await authored.evaluateAll(
        (nodes, before) => nodes.length === before.length
          && nodes.every((node, index) => node === before[index]),
        originals
      );
      expect(sameContent).toBe(true);

      await search.blur();
      const comparison = await observeTransferSectionRenderers(page, profile);
      expect(comparison).toEqual({ frames: sample.frames, sameEditor: sample.sameEditor });
    }
    finally {
      for (const original of originals) {
        await original.dispose();
      }
    }
  });
}

test('Transfer preserves keyed records when only targetKeys change', async ({ page }) => {
  await page.goto('/select-components-hydration.html?case=data');
  await page.addScriptTag({ type: 'module', url: '/transfer-section-renderers.client.ts' });

  const frames = await observeTransferData(page);

  expect(frames).toEqual(reference.data);
});
