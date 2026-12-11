import type { Page } from '@playwright/test';
import { mkdtemp, rm } from 'node:fs/promises';
import { createServer as createHttpServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer, type ViteDevServer } from 'vite';
import { colorPickerMotionViewport } from '../fixtures/color-picker-motion-cases';
import { advanceTreeSelectMotionFrames, installTreeSelectMotionClock } from '../tree-select-motion-metrics';
import { expect, test } from '../test';

test.use({ viewport: colorPickerMotionViewport });

/** Verifies the initial native shell and a draft typed before hydration. */
async function expectHydratedPalette(page: Page, customContainer: boolean) {
  const cacheDir = await mkdtemp(join(tmpdir(), 'antd-color-picker-motion-'));
  let server: ViteDevServer | undefined;
  try {
    server = await createServer({
      configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
      server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
      appType: 'custom',
      cacheDir
    });
    const fixture = new URL('../fixtures/color-picker-motion-hydration.server.ts', import.meta.url);
    const { renderOpenColorPicker } = await server.ssrLoadModule(fileURLToPath(fixture));
    const { body, head } = renderOpenColorPicker(customContainer);

    await page.addInitScript(installTreeSelectMotionClock);
    const query = customContainer ? '?custom-container' : '';
    await page.goto('/select-components-hydration.html' + query);
    await page.addScriptTag({ type: 'module', url: '/color-picker-motion-hydration.client.ts' });
    const target = page.locator('#root');
    await expect(target).toHaveAttribute('data-hydration-ready', 'true');
    await target.evaluate((node, html) => {
      document.head.insertAdjacentHTML('beforeend', html.head);
      node.innerHTML = html.body;
    }, { body, head });

    const popup = page.locator('.motion-audit-popup');
    const draft = popup.locator('[data-color-motion-draft]');
    await expect(popup).toHaveAttribute('hidden');
    const serverPopup = await popup.elementHandle();
    const serverDraft = await draft.elementHandle();
    await draft.evaluate((node: HTMLInputElement) => {
      node.value = 'server draft';
      node.setSelectionRange(1, 4);
    });

    await target.dispatchEvent('hydrate-color-picker');
    await expect(target).toHaveAttribute('data-hydrated', 'true');
    await page.evaluate(advanceTreeSelectMotionFrames, 8);

    await expect(popup).toHaveClass(/ant-zoom-big-appear-active/);
    if (customContainer) {
      await expect(page.locator('[data-color-motion-portal] .motion-audit-popup')).toBeVisible();
    }
    expect(await popup.evaluate((node, before) => node === before, serverPopup)).toBe(true);
    expect(await draft.evaluate((node, before) => node === before, serverDraft)).toBe(true);
    await expect(draft).toHaveValue('server draft');
    expect(await draft.evaluate((node: HTMLInputElement) =>
      [node.selectionStart, node.selectionEnd])).toEqual([1, 4]);
    await expect(page.locator('[data-color-motion-requests]')).toHaveText('[]');
  }
  finally {
    await server?.close();
    await rm(cacheDir, { recursive: true, force: true });
  }
}

test('ColorPicker animates the existing server content after strict hydration', async ({ page }) => {
  await expectHydratedPalette(page, false);
});

test('ColorPicker hydrates the existing palette into its first custom container', async ({ page }) => {
  await expectHydratedPalette(page, true);
});
