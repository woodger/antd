import { createServer as createHttpServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import reference from '../../reference/ant-design-modal-footer-render-reference.json'
  with { type: 'json' };
import type { renderModalFooterFixture } from '../fixtures/modal-footer-render.server';
import { expect, test } from '../test';
import { observeConfirmationFooter, observeOrdinaryFooter } from './modal-footer-render-driver';

const { viewport, locale, timeZone } = reference.reference;
test.use({ viewport, locale, timezoneId: timeZone });

/** Компилирует серверную страницу с той же сборкой пакета, что и браузерный стенд. */
async function serverMarkup(cacheDir: string) {
  const server = await createServer({
    configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
    server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
    appType: 'custom', cacheDir
  });

  try {
    const entry = new URL('../fixtures/modal-footer-render.server.ts', import.meta.url);
    const module = await server.ssrLoadModule(fileURLToPath(entry));
    const render: typeof renderModalFooterFixture = module.renderModalFooterFixture;
    return render();
  }
  finally {
    await server.close();
  }
}

test('Modal matches React computed footer content during lazy mounting and loading', async ({ page }) => {
  await page.goto('/select-components-hydration.html?profile=lazy');
  await page.addScriptTag({ type: 'module', url: '/modal-footer-render.client.ts' });

  expect(await observeOrdinaryFooter(page)).toEqual(reference.profiles.lazy);
});

test('Modal hydrates the forced footer and matches React updates while closed', async ({ page }, testInfo) => {
  const markup = await serverMarkup(testInfo.outputPath('ssr-cache'));
  await page.goto('/select-components-hydration.html?profile=forced&hydrate');
  const host = page.locator('#root');
  await host.evaluate((node, { body, head }) => {
    document.head.insertAdjacentHTML('beforeend', head);
    node.innerHTML = body;
  }, markup);

  const footer = host.locator('.ant-modal-footer');
  const approve = footer.locator('button').nth(1);
  const opener = host.getByRole('button', { name: 'Open modal' });
  const original = await footer.elementHandle();
  const originalButton = await approve.elementHandle();
  await opener.focus();

  try {
    await page.addScriptTag({ type: 'module', url: '/modal-footer-render.client.ts' });
    await expect(host).toHaveAttribute('data-hydrated', 'true');
    await expect(opener).toBeFocused();
    expect(await footer.evaluate((node, first) => node === first, original)).toBe(true);
    expect(await approve.evaluate((node, first) => node === first, originalButton)).toBe(true);

    expect(await observeOrdinaryFooter(page)).toEqual(reference.profiles.forced);
  }
  finally {
    await original.dispose();
    await originalButton.dispose();
  }
});

for (const profile of ['contextual', 'static'] as const) {
  test(`computed footer keeps the asynchronous ${profile} confirmation actions`, async ({ page }) => {
    await page.goto(`/select-components-hydration.html?profile=${profile}`);
    await page.addScriptTag({ type: 'module', url: '/modal-footer-render.client.ts' });

    expect(await observeConfirmationFooter(page)).toEqual(reference.profiles[profile]);
  });
}
