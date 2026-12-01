import { createServer as createHttpServer } from 'node:http';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer, type ViteDevServer } from 'vite';
import type { Locator } from '@playwright/test';
import reference from '../../reference/ant-design-choice-editor-focus-settings-observation.json'
  with { type: 'json' };
import { expect, test } from '../test';

/** Reads the editor and document focus after component and owner callbacks settle. */
function settings(editor: Locator) {
  return editor.evaluate(node => ({
    tag: node.localName,
    tabindex: node.getAttribute('tabindex'),
    autofocus: node.hasAttribute('autofocus'),
    focused: node === document.activeElement,
    activeId: document.activeElement?.id,
    expanded: node.getAttribute('aria-expanded'),
    events: JSON.parse(document.getElementById('settings-events')?.textContent ?? '[]')
  }));
}

for (const { profile, frames } of reference.react) {
  const name = profile.family + '-' + profile.kind;
  test(`autoFocus and tabIndex follow the original editor for ${name}`, async ({ page }) => {
    await page.goto('/choice-editor-focus.html?profile=' + name);
    const editor = page.locator('#settings-field');
    const original = await editor.elementHandle();

    for (const { phase, ...state } of frames) {
      if (phase === 'update') await page.locator('#update-settings').dispatchEvent('click');
      await expect.poll(() => settings(editor), { message: phase }).toEqual(state);
      expect(await editor.evaluate((node, initial) => node === initial, original)).toBe(true);
    }
  });
}

test('updates the native tab order without focusing an existing editor', async ({ page }) => {
  await page.goto('/choice-editor-focus.html?profile=select-update');
  const outside = page.locator('#outside');
  const editor = page.locator('#settings-field');

  await outside.press('Tab');
  await expect(page.locator('#update-settings')).toBeFocused();

  await page.locator('#update-settings').dispatchEvent('click');
  await expect(editor).toHaveAttribute('autofocus', '');
  await expect(page.locator('#update-settings')).toBeFocused();
  await page.locator('#remove-autofocus').dispatchEvent('click');
  await expect(editor).not.toHaveAttribute('autofocus');

  await outside.focus();
  await outside.press('Shift+Tab');
  await expect(editor).toBeFocused();
});

for (const name of ['select-default', 'auto-complete-default']) {
  test(`keeps explicitly authored native focus attributes for ${name}`, async ({ page }) => {
    await page.goto('/choice-editor-focus.html?profile=' + name + '&native');
    const editor = page.locator('#settings-field');

    await expect(page.locator('#outside')).toBeFocused();
    await expect(editor).toHaveAttribute('tabindex', '0');
    await expect(editor).not.toHaveAttribute('autofocus');
    await page.locator('#update-settings').dispatchEvent('click');
    await expect(editor).toHaveAttribute('tabindex', '0');
    await expect(editor).not.toHaveAttribute('autofocus');
  });
}

for (const { profile, mount, nextEditor } of reference.additionalReact.captures) {
  const name = profile.family + '-' + profile.kind;
  if (mount.autofocus) continue;

  test(`matches initial and replacement focus for ${name}`, async ({ page }) => {
    await page.goto('/choice-editor-focus.html?profile=' + name);
    const editor = page.locator('#settings-field');
    await expect.poll(() => settings(editor)).toEqual(mount);

    if (nextEditor) {
      const original = await editor.elementHandle();
      await page.locator('#outside').focus();
      await expect(editor).toHaveAttribute('aria-expanded', 'false');
      await page.locator('#switch-editor').dispatchEvent('click');

      await expect.poll(() => settings(editor)).toEqual(nextEditor);
      expect(await editor.evaluate((node, initial) => node === initial, original)).toBe(false);
    }
  });
}

for (const { profile, mount, sameAfterHydrate } of reference.additionalReact.captures) {
  if (!sameAfterHydrate) continue;
  const name = profile.family + '-' + profile.kind;
  test(`claims the server focus settings without stealing focus for ${name}`, async ({ page }) => {
    const cacheDir = await mkdtemp(join(tmpdir(), 'antd-editor-focus-'));
    let server: ViteDevServer | undefined;
    try {
      server = await createServer({
        configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
        server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
        appType: 'custom',
        cacheDir
      });
      const fixture = new URL('../fixtures/choice-editor-focus.server.ts', import.meta.url);
      const { renderEditorFocusFixture } = await server.ssrLoadModule(fileURLToPath(fixture));
      const { body, head } = renderEditorFocusFixture(profile);
      await page.goto('/choice-editor-focus.html?profile=' + name + '&hydrate');
      const target = page.locator('#root');
      const outside = page.locator('#outside');
      await expect(target).toHaveAttribute('data-hydration', 'ready');
      await target.evaluate((node, html) => {
        document.head.insertAdjacentHTML('beforeend', html.head);
        node.innerHTML = html.body;
      }, { body, head });
      const editor = page.locator('#settings-field');
      const original = await editor.elementHandle();
      await expect(editor).toHaveAttribute('autofocus', '');
      await expect(editor).toHaveAttribute('tabindex', '-1');

      await target.dispatchEvent('hydrate-editor-focus');
      await expect(target).toHaveAttribute('data-hydration', 'complete');
      await expect(outside).toBeFocused();
      await expect.poll(() => settings(editor)).toEqual(mount);
      expect(await editor.evaluate((node, initial) => node === initial, original)).toBe(true);

      await page.locator('#update-settings').dispatchEvent('click');
      await expect(editor).toHaveAttribute('tabindex', '4');
      await editor.focus();
      await expect(editor).toHaveAttribute('aria-expanded', 'true');
      await expect(page.locator('#settings-events')).toHaveText('[["open",true],["focus"]]');
    }
    finally {
      await server?.close();
      await rm(cacheDir, { recursive: true, force: true });
    }
  });
}
