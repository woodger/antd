import { mkdtemp, rm } from 'node:fs/promises';
import { createServer as createHttpServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { createServer, type ViteDevServer } from 'vite';
import { expect, test } from '../test';
import reference from '../fixtures/ant-design-button-content-reference.json' with { type: 'json' };
import type { ButtonContentProfile } from '../fixtures/button-content.types';

for (const name of ['button-mixed', 'button-cjk-link']) {
  test(`hydrates the focused ${name} action and its original content nodes`, async ({ page }) => {
    const entry = reference.cases.find(item => item.name === name);
    if (!entry) {
      throw new Error(`Missing action profile ${name}`);
    }
    const actionSample = entry as ButtonContentProfile;
    const cache = new URL('../../../.upstream/artifacts/button-content-hydration-', import.meta.url);
    const cacheDir = await mkdtemp(fileURLToPath(cache));
    let server: ViteDevServer | undefined;

    try {
      server = await createServer({
        configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
        server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
        appType: 'custom',
        cacheDir
      });
      const fixture = new URL('../fixtures/button-content-hydration.server.ts', import.meta.url);
      const { renderButtonContent } = await server.ssrLoadModule(fileURLToPath(fixture));
      const { body, head } = renderButtonContent(actionSample) as { body: string; head: string; };
      await page.goto(`/select-components-hydration.html?sample=${name}`);
      await page.addScriptTag({ type: 'module', url: '/button-content-hydration.client.ts' });
      const root = page.locator('#root');
      await expect(root).toHaveAttribute('data-hydration-ready', 'true');
      await root.evaluate((node, { body, head }) => {
        document.head.insertAdjacentHTML('beforeend', head);
        node.innerHTML = body;
      }, { body, head });

      const [expected] = entry.frames[0].actions;
      const action = root.locator('#array-action');
      await expect(action).toHaveAccessibleName(expected.text);
      const original = await action.elementHandle();
      const children = await action.locator('.array-label').elementHandles();
      expect(children).toHaveLength(expected.parts.length);
      await action.focus();

      await root.dispatchEvent('hydrate-button-content');

      await expect(root).toHaveAttribute('data-hydrated', 'true');
      await expect(action).toBeFocused();
      await expect(action).toHaveAccessibleName(expected.text);
      await expect(action.locator('.array-label')).toHaveCount(children.length);
      expect(await action.evaluate((node, before) => node === before, original)).toBe(true);
      expect(await action.locator('.array-label').evaluateAll((nodes, before) =>
        nodes.every((node, index) => node === before[index]), children)).toBe(true);
      await page.keyboard.press('Enter');
      await expect(page.getByLabel('Action clicks')).toHaveText('1');
      if (actionSample.href) {
        await expect(page).toHaveURL(/#target$/);
      }
    }
    finally {
      await server?.close();
      await rm(cacheDir, { recursive: true, force: true });
    }
  });
}
