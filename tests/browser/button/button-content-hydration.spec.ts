import { mkdtemp, rm } from 'node:fs/promises';
import { createServer as createHttpServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { createServer, type ViteDevServer } from 'vite';
import { expect, test } from '../test';
import reference from '../fixtures/ant-design-button-content-reference.json' with { type: 'json' };
import spacing from '../../reference/ant-design-button-spacing-reference.json' with { type: 'json' };
import { readButtonSpacing } from '../fixtures/button-spacing-cases';
import type { ButtonContentProfile } from '../fixtures/button-content.types';

for (const name of ['button-mixed', 'button-cjk-link', 'button-composed-caption']) {
  test(`hydrates the focused ${name} action and its original content nodes`, async ({ page }) => {
    const entry = reference.cases.find(item => item.name === name);
    const opaqueCaption = name === 'button-composed-caption';
    if (!entry && !opaqueCaption) {
      throw new Error(`Missing action profile ${name}`);
    }
    const actionSample = entry as ButtonContentProfile | undefined;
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
      const { renderButtonContent, renderButtonSpacing } = await server.ssrLoadModule(
        fileURLToPath(fixture)
      );
      const { body, head }: { body: string; head: string; } = actionSample
        ? renderButtonContent(actionSample) : renderButtonSpacing();
      await page.goto(`/select-components-hydration.html?sample=${name}`);
      await page.addScriptTag({ type: 'module', url: '/button-content-hydration.client.ts' });
      const root = page.locator('#root');
      await expect(root).toHaveAttribute('data-hydration-ready', 'true');
      await root.evaluate((node, { body, head }) => {
        document.head.insertAdjacentHTML('beforeend', head);
        node.innerHTML = body;
      }, { body, head });

      const opaque = spacing.cases.button['single-caption'];
      const expected = entry?.frames[0].actions[0];
      const accessibleName = expected?.text ?? opaque.label;
      const action = root.locator(opaqueCaption ? '#spacing-action' : '#array-action');
      const children = action.locator(opaqueCaption ? '[data-spacing-part]' : '.array-label');
      await expect(action).toHaveAccessibleName(accessibleName);
      const original = await action.elementHandle();
      const originalChildren = await children.elementHandles();
      expect(originalChildren).toHaveLength(expected?.parts.length ?? 2);
      if (opaqueCaption) {
        expect(await action.evaluate(readButtonSpacing, 'ant-btn')).toEqual({
          ...opaque, spaced: false, spacingEm: 0
        });
      }
      await action.focus();

      await root.dispatchEvent('hydrate-button-content');

      await expect(root).toHaveAttribute('data-hydrated', 'true');
      await expect(action).toBeFocused();
      await expect(action).toHaveAccessibleName(accessibleName);
      await expect(children).toHaveCount(originalChildren.length);
      expect(await action.evaluate((node, before) => node === before, original)).toBe(true);
      expect(await children.evaluateAll((nodes, before) =>
        nodes.every((node, index) => node === before[index]), originalChildren)).toBe(true);
      if (opaqueCaption) {
        await expect.poll(() => action.evaluate(readButtonSpacing, 'ant-btn')).toEqual(opaque);
      }
      await page.keyboard.press('Enter');
      await expect(page.getByLabel(opaqueCaption ? 'Caption clicks' : 'Action clicks')).toHaveText('1');
      if (actionSample?.href) {
        await expect(page).toHaveURL(/#target$/);
      }
    }
    finally {
      await server?.close();
      await rm(cacheDir, { recursive: true, force: true });
    }
  });
}
