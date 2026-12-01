import { mkdtemp, rm } from 'node:fs/promises';
import { createServer as createHttpServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { createServer, type ViteDevServer } from 'vite';
import reference from '../fixtures/ant-design-drawer-css-object-reference.json' with { type: 'json' };
import { expect, test } from '../test';

test('hydrates Drawer CSS objects and preserves the focused editor across style changes', async ({ page }) => {
  const cache = new URL('../../../.upstream/artifacts/drawer-css-object-hydration-', import.meta.url);
  const cacheDir = await mkdtemp(fileURLToPath(cache));
  let server: ViteDevServer | undefined;
  try {
    server = await createServer({
      configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
      server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
      appType: 'custom',
      cacheDir
    });
    const entry = new URL('../fixtures/drawer-panel-hydration.server.ts', import.meta.url);
    const { renderDrawerPanel } = await server.ssrLoadModule(fileURLToPath(entry));
    const { body, head } = renderDrawerPanel('css-object');

    await page.goto('/select-components-hydration.html?drawer-css-object');
    await page.addScriptTag({ type: 'module', url: '/drawer-panel-hydration.client.ts' });
    const target = page.locator('#root');
    await expect(target).toHaveAttribute('data-hydration-ready', 'true');
    await target.evaluate((node, markup) => {
      document.head.insertAdjacentHTML('beforeend', markup.head);
      node.innerHTML = markup.body;
    }, { body, head });
    const dialog = page.locator('dialog.probe-root');
    const section = dialog.locator('[data-ant-drawer-section]');
    const input = dialog.locator('input[aria-label="Draft"]');
    const originalEditor = await input.elementHandle();
    const originalPanel = await section.elementHandle();
    await expect(dialog).not.toHaveAttribute('open');

    await target.dispatchEvent('hydrate-drawer-panel');
    await expect(target).toHaveAttribute('data-hydrated', 'true');
    await expect(dialog).toHaveAttribute('open', '');
    await expect(dialog).toHaveCSS('--probe-shell-style', 'shell');
    await expect(dialog).toHaveCSS('--probe-root-order', 'rootStyle');
    expect(await section.evaluate((node, before) => node === before, originalPanel)).toBe(true);
    await input.fill('Edited');
    await input.evaluate(node => (node as HTMLInputElement).setSelectionRange(1, 4));

    for (const [phase, frame] of reference.frames.direct.entries()) {
      if (phase > 0) {
        await page.locator('#probe-update').dispatchEvent('click');
      }

      await expect(section).toHaveCSS('--probe-phase', String(phase));
      const slots = await dialog.evaluate((shell, properties) => Object.fromEntries(
        Object.entries(properties).map(([slot, keys]) => {
          const node = slot === 'root' ? shell : shell.querySelector<HTMLElement>(`.probe-${slot}`);
          const values = node && Object.fromEntries(keys.map(key => [
            key, node.style.getPropertyValue(key)
          ]));
          return [slot, values];
        })
      ), reference.settings.properties);
      expect(slots).toEqual(frame.slots);
      const editor = await input.evaluate((node, before) => {
        const field = node as HTMLInputElement;
        return {
          same: field === before,
          focus: field === document.activeElement,
          value: field.value,
          selection: [field.selectionStart, field.selectionEnd]
        };
      }, originalEditor);
      expect(editor).toEqual(frame.editor);
    }
  }
  finally {
    await server?.close();
    await rm(cacheDir, { recursive: true, force: true });
  }
});
