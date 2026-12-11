import { createServer as createHttpServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import reference from '../../reference/ant-design-input-otp-separator-reference.json'
  with { type: 'json' };
import type { renderOtpSeparators } from '../fixtures/input-otp-separator.server';
import { observeOtpSeparators } from './input-otp-separator-driver';
import { expect, test } from '../test';

const { viewport, locale, timeZone } = reference.reference;
test.use({ viewport, locale, timezoneId: timeZone });

/** Подаёт SSR-разметку из той же сборки, которая используется клиентом. */
async function serverMarkup(cacheDir: string) {
  const server = await createServer({
    configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
    server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
    appType: 'custom', cacheDir
  });

  try {
    const entry = fileURLToPath(new URL('../fixtures/input-otp-separator.server.ts', import.meta.url));
    const module = await server.ssrLoadModule(entry);
    const render: typeof renderOtpSeparators = module.renderOtpSeparators;
    const { body, head } = render();
    return { body, head };
  }
  finally {
    await server.close();
  }
}

test('Input.OTP matches React composed separators while the owner updates length and content', async ({ page }) => {
  await page.goto('/select-components-hydration.html');
  await page.addScriptTag({ type: 'module', url: '/input-otp-separator.client.ts' });

  expect(await observeOtpSeparators(page)).toEqual(reference.transitions);
});

test('Input.OTP hydrates the focused code cell and the original separator editor', async (
  { page }, testInfo
) => {
  const markup = await serverMarkup(testInfo.outputPath('ssr-cache'));
  await page.goto('/select-components-hydration.html?hydrate');
  const target = page.locator('#root');
  await target.evaluate((node, { body, head }) => {
    document.head.insertAdjacentHTML('beforeend', head);
    node.innerHTML = body;
  }, markup);

  const cell = page.getByRole('textbox', { name: 'OTP Input 2', exact: true });
  const draft = page.getByRole('textbox', { name: 'Gap draft 1', exact: true });
  await cell.focus();
  await cell.evaluate((input: HTMLInputElement) => input.setSelectionRange(0, 1));
  const [originalCell, originalDraft] = await Promise.all([cell.elementHandle(), draft.elementHandle()]);

  try {
    await page.addScriptTag({ type: 'module', url: '/input-otp-separator.client.ts' });
    await expect(target).toHaveAttribute('data-hydrated', 'true');
    await expect(cell).toBeFocused();
    expect(await cell.evaluate((node, first) => node === first, originalCell)).toBe(true);
    expect(await draft.evaluate((node, first) => node === first, originalDraft)).toBe(true);
    expect(await cell.evaluate((input: HTMLInputElement) =>
      [input.selectionStart, input.selectionEnd])).toEqual([0, 1]);

    await cell.blur();
    expect(await observeOtpSeparators(page)).toEqual(reference.transitions);
  }
  finally {
    await Promise.all([originalCell.dispose(), originalDraft.dispose()]);
  }
});
