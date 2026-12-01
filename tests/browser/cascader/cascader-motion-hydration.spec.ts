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

test('Cascader hydrates an appearing popup around its existing editor and draft', async ({ page }) => {
  const cacheDir = await mkdtemp(join(tmpdir(), 'antd-cascader-motion-'));
  let server: ViteDevServer | undefined;

  try {
    server = await createServer({
      configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
      server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
      appType: 'custom',
      cacheDir
    });
    const fixture = new URL('../fixtures/cascader-motion-hydration.server.ts', import.meta.url);
    const { renderCascaderMotionFixture } = await server.ssrLoadModule(fileURLToPath(fixture));
    const { body, head } = renderCascaderMotionFixture();
    await page.addInitScript(installTreeSelectMotionClock);
    await page.goto('/select-components-hydration.html');
    await page.addScriptTag({ type: 'module', url: '/cascader-motion-hydration.client.ts' });
    const target = page.locator('#root');
    await expect(target).toHaveAttribute('data-hydration-ready', 'true');
    await target.evaluate((node, html) => {
      document.head.insertAdjacentHTML('beforeend', html.head);
      node.innerHTML = html.body;
    }, { body, head });

    const editor = target.getByRole('combobox', { name: 'Cascader motion', exact: true });
    const popup = target.locator('.motion-audit-popup');
    const draft = popup.locator('[data-motion-draft]');
    await expect(popup).toBeHidden();
    const serverEditor = await editor.elementHandle();
    const serverDraft = await draft.elementHandle();
    await editor.focus();
    await draft.evaluate((input: HTMLInputElement) => {
      input.value = 'Server draft';
      input.setSelectionRange(2, 5);
    });

    await target.dispatchEvent('hydrate-cascader-motion');
    await expect(target).toHaveAttribute('data-hydrated', 'true');
    await page.evaluate(advanceTreeSelectMotionFrames, 6);

    await expect(popup).toHaveClass(/audit-cascader-appear-active/);
    await expect(editor).toBeFocused();
    await expect(draft).toHaveValue('Server draft');
    expect(await draft.evaluate((input: HTMLInputElement) => [
      input.selectionStart, input.selectionEnd
    ])).toEqual([2, 5]);
    expect(await editor.evaluate((node, before) => node === before, serverEditor)).toBe(true);
    expect(await draft.evaluate((node, before) => node === before, serverDraft)).toBe(true);

    await actSelectPopupMotion(page, 'cascader', { type: 'close' });
    await page.evaluate(advanceTreeSelectMotionFrames, 4);
    await expect(popup).toHaveClass(/audit-cascader-leave-active/);
    await expect(editor).toHaveAttribute('aria-expanded', 'false');
    await expect(popup).toHaveCSS('pointer-events', 'none');

    await actSelectPopupMotion(page, 'cascader', { type: 'end', target: 'popup', event: 'animationend' });
    await page.evaluate(advanceTreeSelectMotionFrames, 4);

    await expect(popup).toBeHidden();
    expect(await draft.evaluate((node, before) => node === before, serverDraft)).toBe(true);
  }
  finally {
    await server?.close();
    await rm(cacheDir, { recursive: true, force: true });
  }
});
