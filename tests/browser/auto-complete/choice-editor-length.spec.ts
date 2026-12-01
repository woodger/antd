import { mkdtemp, rm } from 'node:fs/promises';
import { createServer as createHttpServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { ElementHandle, Locator } from '@playwright/test';
import { createServer, type ViteDevServer } from 'vite';
import reference from '../../reference/ant-design-choice-editor-length-reference.json'
  with { type: 'json' };
import { expect, test } from '../test';

test.use({ viewport: reference.reference.viewport, locale: 'en-US', reducedMotion: 'reduce' });

/** Reads the editor attribute and event ledger after a real keyboard edit or owner update. */
function editorState(editor: Locator, original: ElementHandle) {
  return editor.evaluate((field, before) => {
    const root = field.closest<HTMLElement>('.ant-select');
    if (!root || !(field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement)) {
      throw new Error('Expected a mounted selector editor');
    }
    return {
      marker: root.style.getPropertyValue('--author-length'),
      leakedLength: root.hasAttribute('maxlength'),
      editor: field.localName,
      length: field.getAttribute('maxlength'),
      text: field.value,
      expanded: field.getAttribute('aria-expanded'),
      focused: field === document.activeElement,
      sameEditor: field === before,
      events: JSON.parse(document.getElementById('audit-events')?.textContent ?? '[]')
    };
  }, original);
}

for (const sample of reference.cases) {
  test(`maxLength follows the original editor for ${sample.profile.id}`, async ({ page }) => {
    await page.goto('/choice-editor-length.html?profile=' + sample.profile.id);
    const editor = page.getByRole('combobox', { name: 'Audit editor' });
    await editor.focus();
    const original = await editor.elementHandle();

    for (const { action, ...expected } of sample.frames) {
      if (action === 'type') {
        await editor.pressSequentially('abc');
      }
      else if (action !== 'initial') {
        await page.locator('#' + action).dispatchEvent('click');
      }
      await expect.poll(() => editorState(editor, original), { message: action }).toEqual(expected);
    }
  });
}

for (const profile of ['multiple', 'auto-complete']) {
  test(`native maxlength keeps precedence in ${profile}`, async ({ page }) => {
    await page.goto('/choice-editor-length.html?profile=' + profile + '&native');
    const editor = page.getByRole('combobox', { name: 'Audit editor' });
    await expect(editor).toHaveAttribute('maxlength', '1');

    await editor.focus();
    await editor.pressSequentially('abc');

    await expect(editor).toHaveValue('a');
    await expect(page.locator('.choice-audit .ant-select')).toHaveCSS('--author-length', '2');
  });
}

test('AutoComplete retains the server textarea and its generated length through hydration', async ({ page }) => {
  const cacheDir = await mkdtemp(join(tmpdir(), 'antd-editor-length-'));
  let server: ViteDevServer | undefined;

  try {
    server = await createServer({
      configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
      server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
      appType: 'custom',
      cacheDir
    });
    const fixture = new URL('../fixtures/choice-editor-length.server.ts', import.meta.url);
    const { renderEditorLengthFixture } = await server.ssrLoadModule(fileURLToPath(fixture));
    const profile = reference.cases.find(sample => sample.profile.id === 'intrinsic')?.profile;
    const { body, head } = renderEditorLengthFixture(profile);
    await page.goto('/choice-editor-length.html?profile=intrinsic&hydrate');
    const target = page.locator('#root');
    await expect(target).toHaveAttribute('data-hydration', 'ready');
    await target.evaluate((node, html) => {
      document.head.insertAdjacentHTML('beforeend', html.head);
      node.innerHTML = html.body;
    }, { body, head });
    const editor = target.getByRole('combobox', { name: 'Audit editor' });
    const original = await editor.elementHandle();
    await expect(editor).toHaveAttribute('maxlength', '2');
    await editor.focus();

    await target.dispatchEvent('hydrate-editor-length');
    await expect(target).toHaveAttribute('data-hydration', 'complete');
    await expect(editor).toBeFocused();
    await editor.pressSequentially('abc');

    await expect(editor).toHaveValue('ab');
    expect(await editor.evaluate((node, before) => node === before, original)).toBe(true);
  }
  finally {
    await server?.close();
    await rm(cacheDir, { recursive: true, force: true });
  }
});
