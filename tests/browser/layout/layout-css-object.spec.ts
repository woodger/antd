import { mkdtemp, rm } from 'node:fs/promises';
import { createServer as createHttpServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { createServer, type ViteDevServer } from 'vite';
import flexCase from '../fixtures/ant-design-flex-css-object-reference.json' with { type: 'json' };
import spaceCase from '../fixtures/ant-design-space-css-object-reference.json' with { type: 'json' };
import layoutCase from '../fixtures/ant-design-layout-css-object-reference.json' with { type: 'json' };
import { expect, test } from '../test';

const cases = { flex: flexCase, space: spaceCase, layout: layoutCase };

/** Captures the packaged Sider and its editor before JavaScript connects them. */
async function renderLayout() {
  const path = new URL('../../../.upstream/artifacts/layout-css-object-hydration-', import.meta.url);
  const cacheDir = await mkdtemp(fileURLToPath(path));
  let server: ViteDevServer | undefined;
  try {
    server = await createServer({
      configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
      server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
      appType: 'custom',
      cacheDir
    });
    const entry = new URL('../fixtures/layout-css-object.server.ts', import.meta.url);
    const module = await server.ssrLoadModule(fileURLToPath(entry));
    return module.renderLayoutCssObjects('layout');
  }
  finally {
    await server?.close();
    await rm(cacheDir, { recursive: true, force: true });
  }
}

for (const [kind, source] of Object.entries(cases)) {
  test(`matches ${kind} CSS object precedence while keeping the editor active`, async ({ page }) => {
    const hydrate = kind === 'layout';
    const query = hydrate ? 'layout&hydrate' : kind;
    await page.goto(`/select-components-hydration.html?${query}`);
    await page.addScriptTag({ type: 'module', url: '/layout-css-object.client.ts' });
    const root = page.locator('#root');
    const editor = root.locator('input#probe-editor');
    if (hydrate) {
      await expect(root).toHaveAttribute('data-ready', 'true');
      const { head, body } = await renderLayout();
      await root.evaluate((element, markup) => {
        document.head.insertAdjacentHTML('beforeend', markup.head);
        element.innerHTML = markup.body;
      }, { head, body });
      const serverEditor = await editor.elementHandle();

      await root.dispatchEvent('hydrate-layout-style');

      await expect(root).toHaveAttribute('data-hydrated', 'true');
      expect(await editor.evaluate((node, before) => node === before, serverEditor)).toBe(true);
    }
    if (kind === 'flex') {
      await expect(root.locator('#probe-ref')).toHaveText('probe-flex');
      await expect(root.locator('section#probe-flex')).toHaveAttribute('data-custom-label', 'Styled');
    }

    await editor.fill('Edited');
    await editor.evaluate(node => {
      if (!(node instanceof HTMLInputElement)) throw new Error('Missing draft input');
      node.setSelectionRange(1, 4);
    });
    const original = await editor.elementHandle();

    for (const [phase, frame] of source.frames.entries()) {
      if (phase > 0) {
        await root.locator('#probe-update').dispatchEvent('click');
      }
      await expect(root.locator('#probe-phase')).toHaveText(String(phase));
      const slots = await root.evaluate((element, parts) => Object.fromEntries(
        Object.entries(parts).map(([slot, { selector, properties }]) => {
          const node = element.querySelector<HTMLElement>(selector);
          if (!node) throw new Error(`Missing ${selector}`);
          const values = Object.fromEntries(properties.map(key => [
            key, node.style.getPropertyValue(key)
          ]));
          return [slot, values];
        })
      ), source.settings.parts);
      expect(slots).toEqual(frame.slots);
      const state = await editor.evaluate((node, before) => {
        if (!(node instanceof HTMLInputElement)) throw new Error('Missing draft input');
        return {
          same: node === before,
          focus: node === document.activeElement,
          value: node.value,
          selection: [node.selectionStart, node.selectionEnd]
        };
      }, original);
      expect(state).toEqual(frame.editor);
    }
  });
}
