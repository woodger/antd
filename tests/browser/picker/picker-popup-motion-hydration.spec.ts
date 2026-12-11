import { mkdtemp, rm } from 'node:fs/promises';
import { createServer as createHttpServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer, type ViteDevServer } from 'vite';
import reference from '../../reference/ant-design-picker-popup-motion-reference.json' with { type: 'json' };
import { actSelectPopupMotion } from '../select-popup-motion-driver';
import { advanceTreeSelectMotionFrames, installTreeSelectMotionClock } from '../tree-select-motion-metrics';
import { expect, test } from '../test';

test.use({ viewport: reference.viewport });

for (const sample of [
  { name: 'date-default', motion: 'ant-slide-up', end: 'animationend' },
  { name: 'time-range-transition', motion: 'audit-transition', end: 'transitionend' },
  { name: 'time-custom-reverse', motion: 'audit-custom', end: 'animationend', portal: true }
] as const) {
  test(`${sample.name} starts motion around its existing server editor and panel`, async ({ page }) => {
    const cacheDir = await mkdtemp(join(tmpdir(), 'antd-picker-motion-'));
    let server: ViteDevServer | undefined;
    try {
      server = await createServer({
        configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
        server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
        appType: 'custom',
        cacheDir
      });
      const fixture = new URL('../fixtures/picker-popup-motion-hydration.server.ts', import.meta.url);
      const { renderPickerMotionFixture } = await server.ssrLoadModule(fileURLToPath(fixture));
      const { body, head } = renderPickerMotionFixture(sample.name);
      await page.addInitScript(installTreeSelectMotionClock);
      await page.goto('/select-components-hydration.html');
      await page.addScriptTag({ type: 'module', url: '/picker-popup-motion-hydration.client.ts' });
      const target = page.locator('#root');
      await expect(target).toHaveAttribute('data-hydration-ready', 'true');
      await target.evaluate((node, html) => {
        document.head.insertAdjacentHTML('beforeend', html.head);
        node.innerHTML = html.body;
        node.dataset.motionCase = html.caseName;
      }, { body, head, caseName: sample.name });

      const editor = target.locator('.motion-anchor input').first();
      const popup = target.locator('.motion-audit-popup');
      await expect(editor).toHaveAttribute('aria-expanded', 'true');
      await expect(popup).toHaveAttribute('hidden');
      const serverEditor = await editor.elementHandle();
      const serverPopup = await popup.elementHandle();
      const footer = 'portal' in sample ? popup.locator('[data-motion-draft]') : undefined;
      const serverFooter = await footer?.elementHandle();
      if (footer) {
        await expect(target.locator('.motion-popup-host .motion-audit-popup')).toHaveCount(0);
        await footer.evaluate((node: HTMLInputElement) => { node.value = 'Server footer draft'; });
      }
      await editor.focus();
      await editor.evaluate((node: HTMLInputElement) => node.setSelectionRange(1, 4));

      await target.dispatchEvent('hydrate-picker-motion');
      await expect(target).toHaveAttribute('data-hydrated', 'true');
      await page.evaluate(advanceTreeSelectMotionFrames, 6);
      const appear = new RegExp(`${sample.motion}-appear-active`);
      await expect(popup).toHaveClass(appear);
      await expect(editor).toBeFocused();
      expect(await editor.evaluate((node, before) => node === before, serverEditor)).toBe(true);
      expect(await popup.evaluate((node, before) => node === before, serverPopup)).toBe(true);
      expect(await editor.evaluate((node: HTMLInputElement) =>
        [node.selectionStart, node.selectionEnd])).toEqual([1, 4]);
      if (footer) {
        await expect(target.locator('.motion-popup-host .motion-audit-popup')).toHaveCount(1);
        await expect(footer).toHaveAttribute('data-mount-host', 'portal');
        await expect(footer).toHaveValue('Server footer draft');
        expect(await footer.evaluate((node, before) => node === before, serverFooter)).toBe(true);
      }

      await actSelectPopupMotion(page, 'picker', { type: 'close' });
      await page.evaluate(advanceTreeSelectMotionFrames, 4);
      const leave = new RegExp(`${sample.motion}-leave-active`);
      await expect(popup).toHaveClass(leave);
      await expect(popup).toHaveAttribute('inert');
      await expect(editor).toHaveAttribute('aria-expanded', 'false');

      await actSelectPopupMotion(page, 'picker', { type: 'end', target: 'popup', event: sample.end });
      await page.evaluate(advanceTreeSelectMotionFrames, 4);
      await expect(popup).toHaveAttribute('hidden');
      await expect(popup).toHaveAttribute('inert');
      expect(await popup.evaluate((node, before) => node === before, serverPopup)).toBe(true);
      await expect(editor).toBeFocused();

      await actSelectPopupMotion(page, 'picker', { type: 'open' });
      await page.evaluate(advanceTreeSelectMotionFrames, 6);
      const enter = new RegExp(`${sample.motion}-enter-active`);
      await expect(popup).toHaveClass(enter);
      expect(await popup.evaluate((node, before) => node === before, serverPopup)).toBe(true);
      await expect(editor).toBeFocused();
    }
    finally {
      await server?.close();
      await rm(cacheDir, { recursive: true, force: true });
    }
  });
}
