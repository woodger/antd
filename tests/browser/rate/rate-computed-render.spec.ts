import { createServer as createHttpServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import registry from '../../porting-registry';
import reference from '../../reference/ant-design-rate-computed-render-reference.json'
  with { type: 'json' };
import type { renderRateComputedFixture } from '../fixtures/rate-computed-render.server';
import { expect, test } from '../test';
import { observeRateRender, rateRenderDirections } from './rate-computed-render-driver';

const { viewport, locale, timeZone } = reference.reference;
test.use({ viewport, locale, timezoneId: timeZone });

/** Компилирует серверную разметку из свежей публичной сборки. */
async function serverMarkup(cacheDir: string) {
  const server = await createServer({
    configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
    server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
    appType: 'custom', cacheDir
  });

  try {
    const entry = new URL('../fixtures/rate-computed-render.server.ts', import.meta.url);
    const fixture = await server.ssrLoadModule(fileURLToPath(entry));
    const render: typeof renderRateComputedFixture = fixture.renderRateComputedFixture;
    return render();
  }
  finally {
    await server.close();
  }
}

for (const direction of rateRenderDirections) {
  test(`Rate matches React computed characters and stars in ${direction}`, async ({ page }) => {
    expect(reference.reference).toMatchObject({
      version: registry.upstream.version, revision: registry.upstream.revision, repeat: 2
    });
    await page.goto(`/select-components-hydration.html?direction=${direction}`);
    await page.addScriptTag({ type: 'module', url: '/rate-computed-render.client.ts' });

    expect(await observeRateRender(page, direction)).toEqual(reference.profiles[direction]);
    await expect(page.getByRole('radiogroup', { name: 'Computed rating', exact: true }))
      .toHaveCount(1);
  });
}

test('Rate hydrates a copied star and preserves its focused radio through changes', async ({ page }, testInfo) => {
  const markup = await serverMarkup(testInfo.outputPath('ssr-cache'));
  await page.goto('/select-components-hydration.html?hydrate');
  const root = page.locator('#root');
  await root.evaluate((node, { body, head }) => {
    document.head.insertAdjacentHTML('beforeend', head);
    node.innerHTML = body;
  }, markup);

  const rating = page.getByRole('radiogroup', { name: 'Computed rating', exact: true });
  const radio = rating.getByRole('radio', { name: '1', exact: true });
  const original = await radio.elementHandle();
  await radio.focus();

  try {
    await page.addScriptTag({ type: 'module', url: '/rate-computed-render.client.ts' });
    await expect(root).toHaveAttribute('data-hydrated', 'true');
    await expect(radio).toBeFocused();
    expect(await radio.evaluate((node, before) => node === before, original)).toBe(true);

    await page.locator('#computed-rate-next').dispatchEvent('click');
    await expect(rating.locator('[data-rate-copy]')).toHaveCount(0);
    await expect(radio).toBeFocused();
    expect(await radio.evaluate((node, before) => node === before, original)).toBe(true);

    await radio.press('Enter');
    await expect(page.locator('#computed-rate-events')).toHaveText('[1]');
  }
  finally {
    await original.dispose();
  }
});
