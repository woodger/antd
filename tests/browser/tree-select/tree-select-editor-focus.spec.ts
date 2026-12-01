import { createServer as createHttpServer } from 'node:http';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Locator } from '@playwright/test';
import { createServer, type ViteDevServer } from 'vite';
import reference from '../../reference/ant-design-dependent-select-editor-focus-observation.json'
  with { type: 'json' };
import { expect, test } from '../test';

/** Reads the active element, its attributes, and ordered focus and open callbacks. */
function focusFrame(editor: Locator) {
  return editor.evaluate(node => ({
    tag: node.localName, autofocus: node.hasAttribute('autofocus'),
    tabindex: node.getAttribute('tabindex'), focused: node === document.activeElement,
    activeId: document.activeElement?.id, expanded: node.getAttribute('aria-expanded'),
    events: JSON.parse(document.getElementById('focus-owner-events')?.textContent ?? '[]')
  }));
}

const cases = reference.react.filter(sample => sample.profile.family === 'tree-select');

for (const { profile, frames } of cases) {
  test(`matches TreeSelect mount focus and tab order for ${profile.kind}`, async ({ page }) => {
    await page.goto('/tree-select-editor-focus.html?profile=' + profile.kind);
    const editor = page.locator('#focus-owner-field');
    const original = await editor.elementHandle();

    for (const { phase, ...state } of frames) {
      if (phase === 'update') await page.locator('#update-owner-focus').dispatchEvent('click');
      await expect.poll(() => focusFrame(editor), { message: phase }).toEqual(state);
      expect(await editor.evaluate((node, initial) => node === initial, original)).toBe(true);
    }
  });
}

test('honors explicit native autofocus and tabindex when both forms are supplied', async ({ page }) => {
  await page.goto('/tree-select-editor-focus.html?profile=default&native');
  const editor = page.locator('#focus-owner-field');

  await expect(page.locator('#outside')).toBeFocused();
  await expect(editor).toHaveAttribute('tabindex', '0');
  await expect(editor).not.toHaveAttribute('autofocus');
  await expect(page.locator('#focus-owner-events')).toHaveText('[]');
});

test('hydrates a server editor with autofocus while preserving focus outside', async ({ page }) => {
  const cacheDir = await mkdtemp(join(tmpdir(), 'antd-tree-select-editor-focus-'));
  let server: ViteDevServer | undefined;
  try {
    server = await createServer({
      configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
      server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
      appType: 'custom',
      cacheDir
    });
    const fixture = new URL('../fixtures/tree-select-editor-focus.server.ts', import.meta.url);
    const { renderTreeSelectEditorFocus } = await server.ssrLoadModule(fileURLToPath(fixture));
    const { body, head } = renderTreeSelectEditorFocus({ kind: 'editor', initial: true });
    await page.goto('/tree-select-editor-focus.html?profile=editor&hydrate');
    const target = page.locator('#root');
    await expect(target).toHaveAttribute('data-hydration', 'ready');
    await target.evaluate((node, html) => {
      document.head.insertAdjacentHTML('beforeend', html.head);
      node.innerHTML = html.body;
    }, { body, head });
    const editor = page.locator('#focus-owner-field');
    const original = await editor.elementHandle();
    await expect(editor).toHaveAttribute('autofocus', '');
    await expect(editor).toHaveAttribute('tabindex', '-1');

    await target.dispatchEvent('hydrate-owner-focus');
    await expect(target).toHaveAttribute('data-hydration', 'complete');
    await expect(page.locator('#outside')).toBeFocused();
    await expect(editor).toHaveAttribute('autofocus', '');
    expect(await editor.evaluate((node, initial) => node === initial, original)).toBe(true);
    await expect(page.locator('#focus-owner-events')).toHaveText('[]');

    await editor.focus();
    await expect(editor).toHaveAttribute('aria-expanded', 'true');
    await expect(page.locator('#focus-owner-events')).toHaveText('[["open",true],["focus"]]');
  }
  finally {
    await server?.close();
    await rm(cacheDir, { recursive: true, force: true });
  }
});
