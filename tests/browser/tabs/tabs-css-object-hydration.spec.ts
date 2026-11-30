import { createServer as createHttpServer } from 'node:http';
import { mkdtemp, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { createServer, type ViteDevServer } from 'vite';
import { expect, test } from '../test';

test('hydration retains a styled Tabs panel and its focused draft', async ({ page }) => {
  const artifacts = new URL('../../../.upstream/artifacts/tabs-css-hydration-', import.meta.url);
  const cache = await mkdtemp(fileURLToPath(artifacts));
  let server: ViteDevServer | undefined;
  try {
    server = await createServer({
      configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
      server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
      appType: 'custom',
      cacheDir: cache
    });
    const url = new URL('../fixtures/tabs-css-object-hydration.server.ts', import.meta.url);
    const { renderTabsCssObjects } = await server.ssrLoadModule(fileURLToPath(url));
    const { head, body } = renderTabsCssObjects();
    await page.goto('/tabs-css-object-hydration.html');
    await page.evaluate(({ head, body }) => {
      const host = document.getElementById('root');
      if (!host) throw new Error('Missing Tabs CSS hydration target');

      document.head.insertAdjacentHTML('beforeend', head);
      host.innerHTML = body;
    }, { head, body });
    const root = page.locator('#tabs-css-object');
    const header = root.locator('.ant-tabs-nav');
    const panel = root.getByRole('tabpanel');
    const draft = panel.getByRole('textbox');
    const popup = page.locator('.tabs-css-object-popup');
    const retained = [root, header, panel, draft, popup];
    const previousNodes = await Promise.all(retained.map(node => node.elementHandle()));
    await draft.fill('Edited before hydration');
    await draft.evaluate(node => (node as HTMLInputElement).setSelectionRange(1, 5));
    await expect(popup).toBeHidden();
    await expect(popup.locator('[role="listbox"]')).toHaveCount(0);

    await page.addScriptTag({ type: 'module', url: '/tabs-css-object-hydration.client.ts' });
    await page.waitForFunction(() => Boolean(window.disposeTabsCssObjects));

    await expect(popup).toBeVisible();
    await expect(popup).toHaveCSS('z-index', '0');
    await expect(header).toHaveCSS('padding-top', '0px');
    expect(await header.evaluate(node => (node as HTMLElement).style.marginBottom)).toBe('');
    await expect(panel).toHaveCSS('font-weight', '680');

    await page.getByLabel('Tabs style phase').selectOption('0');

    await expect(popup).toHaveCSS('border-radius', '7px');
    await expect(header).toHaveCSS('margin-bottom', '5px');
    await expect(panel).toHaveCSS('padding-inline-start', '16px');
    await expect(draft).toBeFocused();
    await expect(draft).toHaveValue('Edited before hydration');
    expect(await draft.evaluate(node => {
      const input = node as HTMLInputElement;
      return [input.selectionStart, input.selectionEnd];
    })).toEqual([1, 5]);
    for (const [index, node] of retained.entries()) {
      expect(await node.evaluate((element, old) => element === old, previousNodes[index])).toBe(true);
    }

    await page.evaluate(() => window.disposeTabsCssObjects?.());
    await expect(root).toHaveCount(0);
    await expect(popup).toHaveCount(0);
    await Promise.all(previousNodes.map(node => node?.dispose()));
  }
  finally {
    await server?.close();
    await rm(cache, { recursive: true });
  }
});
