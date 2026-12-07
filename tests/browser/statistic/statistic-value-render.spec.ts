import { createServer as createHttpServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import reference from '../../reference/ant-design-statistic-value-render-reference.json'
  with { type: 'json' };
import type { renderStatisticValueFixture } from '../fixtures/statistic-value-render.server';
import { expect, test } from '../test';
import { observeStatisticValue, statisticContentWithNativeSpacing } from './statistic-value-render-driver';

const { viewport, locale, timeZone } = reference.reference;
test.use({ viewport, locale, timezoneId: timeZone });
const expected = {
  ...reference.browser,
  frames: reference.browser.frames.map(frame => ({
    ...frame, content: statisticContentWithNativeSpacing(frame.content)
  }))
};

/** Собирает серверную разметку из публичного пакета через Vite SSR. */
async function serverMarkup(cacheDir: string) {
  const server = await createServer({
    configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
    server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
    appType: 'custom', cacheDir
  });

  try {
    const url = new URL('../fixtures/statistic-value-render.server.ts', import.meta.url);
    const fixture = await server.ssrLoadModule(fileURLToPath(url));
    const render: typeof renderStatisticValueFixture = fixture.renderStatisticValueFixture;
    return render();
  }
  finally {
    await server.close();
  }
}

test('Statistic valueRender keeps branch, caption, and formatter order from React', async ({ page }) => {
  await page.goto('/select-components-hydration.html');
  await page.addScriptTag({ type: 'module', url: '/statistic-value-render.client.ts' });

  expect(await observeStatisticValue(page)).toEqual(expected);
});

test('Statistic hydrates the computed value and preserves the focused title editor', async ({ page }, testInfo) => {
  const markup = await serverMarkup(testInfo.outputPath('ssr-cache'));
  await page.goto('/select-components-hydration.html?hydrate');
  const host = page.locator('#root');
  await host.evaluate((target, { body, head }) => {
    document.head.insertAdjacentHTML('beforeend', head);
    target.innerHTML = body;
  }, markup);

  const root = host.locator('.runtime-statistic');
  const title = root.locator('[data-title-editor]');
  const value = root.locator('.authored-value');
  const originals = await Promise.all([root, title, value].map(locator => locator.elementHandle()));
  await title.focus();

  try {
    await page.addScriptTag({ type: 'module', url: '/statistic-value-render.client.ts' });
    await expect(host).toHaveAttribute('data-hydrated', 'true');
    await expect(title).toBeFocused();

    const sameNodes = await Promise.all([root, title, value].map((locator, index) =>
      locator.evaluate((node, original) => node === original, originals[index])));
    expect(sameNodes).toEqual([true, true, true]);

    await title.blur();
    expect(await observeStatisticValue(page)).toEqual(expected);
  }
  finally {
    for (const original of originals) {
      await original.dispose();
    }
  }
});
