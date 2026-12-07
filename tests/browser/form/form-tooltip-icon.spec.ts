import { createServer as createHttpServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import reference from '../../reference/ant-design-form-tooltip-icon-reference.json'
  with { type: 'json' };
import type { renderFormTooltipIcon } from '../fixtures/form-tooltip-icon.server';
import { observeFormTooltipIcon } from './form-tooltip-icon-driver';
import { expect, test } from '../test';

const { viewport, locale, timeZone } = reference.reference;
test.use({ viewport, locale, timezoneId: timeZone });

/** Загружает серверную разметку из той же сборки пакета, что и клиент. */
async function serverMarkup(cacheDir: string) {
  const server = await createServer({
    configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
    server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
    appType: 'custom', cacheDir
  });

  try {
    const entry = fileURLToPath(new URL('../fixtures/form-tooltip-icon.server.ts', import.meta.url));
    const module = await server.ssrLoadModule(entry);
    const render: typeof renderFormTooltipIcon = module.renderFormTooltipIcon;
    const { body, head } = render();
    return { body, head };
  }
  finally {
    await server.close();
  }
}

test('FormItem composes its tooltip icon and retains the same fragment through fallback', async ({ page }) => {
  await page.goto('/select-components-hydration.html');
  await page.addScriptTag({ type: 'module', url: '/form-tooltip-icon.client.ts' });

  expect(await observeFormTooltipIcon(page)).toEqual(reference.browser);
});

test('FormItem hydrates a focused editor and the original tooltip icon', async ({ page }, testInfo) => {
  const markup = await serverMarkup(testInfo.outputPath('ssr-cache'));
  await page.goto('/select-components-hydration.html?hydrate');
  const target = page.locator('#root');
  await target.evaluate((node, { body, head }) => {
    document.head.insertAdjacentHTML('beforeend', head);
    node.innerHTML = body;
  }, markup);

  const editor = target.locator('#form-icon-editor');
  const piece = target.locator('[data-form-hint="provider"]');
  await editor.focus();
  await editor.evaluate((input: HTMLInputElement) => input.setSelectionRange(1, 3));
  const [originalEditor, originalPiece] = await Promise.all([
    editor.elementHandle(), piece.elementHandle()
  ]);

  try {
    await page.addScriptTag({ type: 'module', url: '/form-tooltip-icon.client.ts' });
    await expect(target).toHaveAttribute('data-hydrated', 'true');
    await expect(editor).toBeFocused();
    expect(await editor.evaluate((node, first) => node === first, originalEditor)).toBe(true);
    expect(await piece.evaluate((node, first) => node === first, originalPiece)).toBe(true);
    expect(await editor.evaluate((input: HTMLInputElement) =>
      [input.selectionStart, input.selectionEnd])).toEqual([1, 3]);

    expect(await observeFormTooltipIcon(page)).toEqual(reference.browser);
  }
  finally {
    await Promise.all([originalEditor.dispose(), originalPiece.dispose()]);
  }
});
