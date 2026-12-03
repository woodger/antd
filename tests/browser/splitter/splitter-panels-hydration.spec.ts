import { mkdtemp, rm } from 'node:fs/promises';
import { createServer as createHttpServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Page } from '@playwright/test';
import { createServer, type ViteDevServer } from 'vite';
import { expect, test } from '../test';

/** Hydrates the selected content form after a native edit to the server-rendered panel. */
async function checkPanelHydration(page: Page, composed: boolean) {
  const cacheDir = await mkdtemp(join(tmpdir(), 'antd-splitter-panels-'));
  let server: ViteDevServer | undefined;

  try {
    server = await createServer({
      configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
      server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
      appType: 'custom',
      cacheDir
    });
    const fixture = new URL('../fixtures/splitter-panels-hydration.server.ts', import.meta.url);
    const { renderSplitterPanelFixture } = await server.ssrLoadModule(fileURLToPath(fixture));
    const { body, head } = renderSplitterPanelFixture(composed);
    const query = composed ? '?composed' : '';
    await page.goto(`/select-components-hydration.html${query}`);
    await page.addScriptTag({ type: 'module', url: '/splitter-panels-hydration.client.ts' });
    const target = page.locator('#root');
    await expect(target).toHaveAttribute('data-hydration-ready', 'true');
    await target.evaluate((node, html) => {
      document.head.insertAdjacentHTML('beforeend', html.head);
      node.innerHTML = html.body;
    }, { body, head });

    const panel = target.locator('.declared-panel-alpha');
    const editor = panel.getByRole('textbox', { name: 'Alpha editor', exact: true });
    await expect(panel).toHaveCSS('flex-basis', '30%');
    await expect(editor).toHaveValue('Alpha draft');
    const original = await editor.elementHandle();
    await editor.fill('Server draft');
    await editor.evaluate((input: HTMLInputElement) => input.setSelectionRange(1, 6));

    await target.dispatchEvent('hydrate-splitter-panels');

    await expect(target).toHaveAttribute('data-hydrated', 'true');
    await expect(panel).toHaveCSS('flex-basis', '180px');
    await expect(editor).toBeFocused();
    await expect(editor).toHaveValue('Server draft');
    expect(await editor.evaluate((node, before) => node === before, original)).toBe(true);
    expect(await editor.evaluate((input: HTMLInputElement) => [
      input.selectionStart, input.selectionEnd
    ])).toEqual([1, 6]);
    await expect(target.getByLabel('Panel ref')).toHaveText('DIV');
    await expect(target.getByLabel('Panel events')).toHaveText('[]');

    if (composed) {
      await expect(panel).toContainText('Panel 0: Alpha');
      await expect(target.locator('.ant-splitter-bar-dragger-icon')).toHaveText('0 Drag');
      await expect(target.getByRole('button', { name: 'Toggle start panel' })).toHaveText('0 Fold');
      await expect(target.getByRole('button', { name: 'Toggle end panel' })).toHaveText('0 Expand');
    }
  }
  finally {
    await server?.close();
    await rm(cacheDir, { recursive: true, force: true });
  }
}

test('Splitter.Panel hydrates the measured root around a focused server editor', async ({ page }) => {
  await checkPanelHydration(page, false);
});

test('Splitter hydrates composed panels and custom icons around the same editor', async ({ page }) => {
  await checkPanelHydration(page, true);
});
