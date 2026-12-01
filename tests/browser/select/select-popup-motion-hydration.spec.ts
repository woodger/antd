import { mkdtemp, rm } from 'node:fs/promises';
import { createServer as createHttpServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer, type ViteDevServer } from 'vite';
import { actSelectPopupMotion } from '../select-popup-motion-driver';
import {
  advanceTreeSelectMotionFrames, installTreeSelectMotionClock
} from '../tree-select-motion-metrics';
import { expect, test } from '../test';

for (const caseName of ['select-default', 'auto-complete-default']) {
  test(`${caseName} keeps the server editor and runs appear after strict hydration`, async ({ page }) => {
    const cacheDir = await mkdtemp(join(tmpdir(), 'antd-select-motion-'));
    let server: ViteDevServer | undefined;

    try {
      server = await createServer({
        configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
        server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
        appType: 'custom',
        cacheDir
      });
      const fixture = new URL('../fixtures/select-popup-motion-hydration.server.ts', import.meta.url);
      const { renderSelectMotionFixture } = await server.ssrLoadModule(fileURLToPath(fixture));
      const { body, head } = renderSelectMotionFixture(caseName);
      await page.addInitScript(installTreeSelectMotionClock);
      await page.goto('/select-components-hydration.html');
      await page.addScriptTag({ type: 'module', url: '/select-popup-motion-hydration.client.ts' });
      const target = page.locator('#root');
      await expect(target).toHaveAttribute('data-hydration-ready', 'true');
      await target.evaluate((node, html) => {
        document.head.insertAdjacentHTML('beforeend', html.head);
        node.innerHTML = html.body;
        node.dataset.motionCase = html.caseName;
      }, { body, head, caseName });

      const editor = target.getByRole('combobox', { name: 'Popup motion query' });
      const popup = page.locator('.motion-audit-popup');
      await expect(editor).toHaveAttribute('aria-expanded', 'false');
      await expect(popup).toHaveCount(0);
      const serverEditor = await editor.elementHandle();
      await editor.focus();

      await target.dispatchEvent('hydrate-select-motion');
      await expect(target).toHaveAttribute('data-hydrated', 'true');
      await page.evaluate(advanceTreeSelectMotionFrames, 6);

      await expect(editor).toHaveAttribute('aria-expanded', 'true');
      await expect(editor).toBeFocused();
      await expect(popup).toHaveClass(/ant-slide-up-appear-active/);
      expect(await editor.evaluate((node, before) => node === before, serverEditor)).toBe(true);
      await actSelectPopupMotion(page, 'select', { type: 'query', value: 'Al', start: 0, end: 1 });
      expect(await editor.evaluate((input: HTMLInputElement) => [
        input.value, input.selectionStart, input.selectionEnd
      ])).toEqual(['Al', 0, 1]);
      const firstPopup = await popup.elementHandle();

      await actSelectPopupMotion(page, 'select', { type: 'escape' });
      await page.evaluate(advanceTreeSelectMotionFrames, 4);
      await expect(popup).toHaveClass(/ant-slide-up-leave-active/);
      await expect(popup).toHaveCSS('pointer-events', 'none');
      await expect(editor).toHaveAttribute('aria-expanded', 'false');
      await actSelectPopupMotion(page, 'select', {
        type: 'end', target: 'popup', event: 'animationend'
      });
      await page.evaluate(advanceTreeSelectMotionFrames, 4);

      const retained = caseName === 'auto-complete-default';
      await expect(popup).toHaveCount(retained ? 1 : 0);
      await expect(popup).toBeHidden();
      await actSelectPopupMotion(page, 'select', { type: 'open' });
      await page.evaluate(advanceTreeSelectMotionFrames, 6);
      await expect(popup).toHaveClass(/ant-slide-up-enter-active/);
      expect(await popup.evaluate((node, before) => node === before, firstPopup)).toBe(retained);
      await expect(editor).toBeFocused();
    }
    finally {
      await server?.close();
      await rm(cacheDir, { recursive: true, force: true });
    }
  });
}
