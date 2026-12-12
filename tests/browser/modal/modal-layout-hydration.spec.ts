import { mkdtemp, rm } from 'node:fs/promises';
import { createServer as createHttpServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import type { Page } from '@playwright/test';
import { createServer, type ViteDevServer } from 'vite';
import { modalLocalLayoutViewport, readModalLocalLayout } from '../fixtures/modal-local-layout-cases';
import { expect, test } from '../test';

type ModalMarkup = { body: string; head: string };

/** Renders the same package fixture used by the strict browser hydrator. */
async function withLayoutMarkup(profile: string, run: (markup: ModalMarkup) => Promise<void>) {
  const cache = new URL('../../../.upstream/artifacts/modal-layout-hydration-', import.meta.url);
  const cacheDir = await mkdtemp(fileURLToPath(cache));
  let server: ViteDevServer | undefined;
  try {
    server = await createServer({
      configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
      server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
      appType: 'custom',
      cacheDir
    });
    const entry = new URL('../fixtures/modal-layout.server.ts', import.meta.url);
    const { renderModalLayout } = await server.ssrLoadModule(fileURLToPath(entry));
    const { body, head } = renderModalLayout(profile);
    await run({ body, head });
  }
  finally {
    await server?.close();
    await rm(cacheDir, { recursive: true, force: true });
  }
}

/** Inserts the actual server markup before the client attaches. */
async function placeServerMarkup(page: Page, profile: string, markup: ModalMarkup) {
  await page.goto(`/modal-layout.html?profile=${profile}&hydrate`);
  const root = page.locator('#root');
  await expect(root).toHaveAttribute('data-ready', 'true');
  await root.evaluate((node, { body, head }) => {
    document.head.insertAdjacentHTML('beforeend', head);
    node.innerHTML = body;
  }, markup);
  return root;
}

test('hydrates a responsive Modal and moves the same editor into its configured portal', async ({ page }) => {
  await withLayoutMarkup('prefix-breakpoint', async markup => {
    await page.setViewportSize({ width: 819, height: 720 });
    const root = await placeServerMarkup(page, 'prefix-breakpoint', markup);

    const dialog = page.locator('dialog');
    const input = dialog.locator('#layout-editor');
    const original = await input.elementHandle();
    await expect(dialog).not.toHaveAttribute('open');

    await root.dispatchEvent('hydrate-modal-layout');

    await expect(root).toHaveAttribute('data-hydrated', 'true');
    await expect(page.locator('#layout-host dialog')).toBeVisible();
    await expect(dialog).toHaveCSS('width', '300px');
    expect(await input.evaluate((node, before) => node === before, original)).toBe(true);
    await input.fill('Edited');
    await input.evaluate((node: HTMLInputElement) => node.setSelectionRange(1, 4));

    await page.setViewportSize({ width: 820, height: 720 });

    await expect(dialog).toHaveCSS('width', '430px');
    await expect(input).toBeFocused();
    await expect(input).toHaveValue('Edited');
    expect(await input.evaluate((node: HTMLInputElement) => [node.selectionStart, node.selectionEnd]))
      .toEqual([1, 4]);
  });
});

test('hydrates the existing editor into a transformed Modal portal', async ({ page }) => {
  await withLayoutMarkup('local-portal', async markup => {
    await page.setViewportSize(modalLocalLayoutViewport);
    const root = await placeServerMarkup(page, 'local-portal', markup);
    const input = page.locator('dialog input');
    const original = await input.elementHandle();
    await expect(page.locator('#local-modal-host dialog')).toHaveCount(0);

    await root.dispatchEvent('hydrate-modal-layout');
    await expect(root).toHaveAttribute('data-hydrated', 'true');
    const opener = page.getByRole('button', { name: 'Open local Modal' });
    await opener.click();

    await expect(page.locator('#local-modal-host dialog:modal')).toHaveCount(1);
    await expect.poll(() => page.evaluate(readModalLocalLayout)).toEqual([270, 220, 320, 160]);
    expect(await input.evaluate((node, before) => node === before, original)).toBe(true);
    await input.fill('Hydrated draft');
    await expect(input).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(opener).toBeFocused();
  });
});
