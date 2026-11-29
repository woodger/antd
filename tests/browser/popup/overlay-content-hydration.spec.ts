import { mkdtemp, rm } from 'node:fs/promises';
import { createServer as createHttpServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { createServer, type ViteDevServer } from 'vite';
import { expect, test } from '../test';
import reference from '../fixtures/ant-design-overlay-content-reference.json'
  with { type: 'json' };
import type { OverlayContentProfile } from '../fixtures/overlay-content.types';

for (const name of [
  'popover-retained', 'popconfirm-retained', 'avatar-group-retained', 'avatar-group-force'
]) {
  test(`hydrates the structured ${name} panel in its original DOM`, async ({ page }) => {
    const entry = reference.cases.find(item => item.name === name);
    if (!entry) {
      throw new Error(`Missing overlay profile ${name}`);
    }
    const sample = entry as OverlayContentProfile;
    const cache = new URL('../../../.upstream/artifacts/overlay-content-hydration-', import.meta.url);
    const cacheDir = await mkdtemp(fileURLToPath(cache));
    let server: ViteDevServer | undefined;

    try {
      server = await createServer({
        configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
        server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
        appType: 'custom',
        cacheDir
      });
      const module = new URL('../fixtures/overlay-content-hydration.server.ts', import.meta.url);
      const { renderOverlayContent } = await server.ssrLoadModule(fileURLToPath(module));
      const { body, head } = renderOverlayContent(sample) as { body: string; head: string; };
      await page.goto(`/select-components-hydration.html?sample=${name}`);
      await page.addScriptTag({ type: 'module', url: '/overlay-content-hydration.client.ts' });
      const root = page.locator('#root');
      await expect(root).toHaveAttribute('data-hydration-ready', 'true');
      await root.evaluate((target, markup) => {
        document.head.insertAdjacentHTML('beforeend', markup.head);
        target.innerHTML = markup.body;
      }, { body, head });

      const popup = root.locator('[data-ant-popover]');
      const delegate = sample.family === 'avatar-group';
      const trigger = root.locator(delegate ? '.ant-avatar-group-more' : '[data-content-trigger]');
      const draft = popup.locator('[aria-label="Overlay draft"]');
      const originalPopup = await popup.elementHandle();
      const originalTrigger = await trigger.elementHandle();
      await trigger.focus();
      await expect(popup).toBeHidden();
      const originalDraft = delegate ? undefined : await draft.elementHandle();
      if (delegate) {
        await expect(draft).toHaveCount(0);
        await expect(popup).not.toContainText('Nested');
      }
      else {
        await draft.evaluate((field: HTMLInputElement) => { field.value = 'Before hydration'; });
      }

      await root.dispatchEvent('hydrate-overlay-content');

      await expect(root).toHaveAttribute('data-hydrated', 'true');
      await expect(trigger).toBeFocused();
      expect(await popup.evaluate((node, before) => node === before, originalPopup)).toBe(true);
      expect(await trigger.evaluate((node, before) => node === before, originalTrigger)).toBe(true);
      await expect(popup).toContainText('Title 1 Nested');
      await expect(draft).toHaveValue(delegate ? 'Initial draft' : 'Before hydration');
      if (originalDraft) {
        expect(await draft.evaluate((node, before) => node === before, originalDraft)).toBe(true);
      }
      if (sample.forceRender) {
        await expect(popup).toBeHidden();
      }
      else {
        await expect(popup).toBeVisible();
        await expect(trigger).toHaveAttribute('aria-controls', 'structured-panel');
        await expect(popup).toHaveAccessibleName('Title 1 Nested');
      }
    }
    finally {
      await server?.close();
      await rm(cacheDir, { recursive: true, force: true });
    }
  });
}
