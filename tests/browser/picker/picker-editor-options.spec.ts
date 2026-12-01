import { mkdtemp, rm } from 'node:fs/promises';
import { createServer as createHttpServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Page } from '@playwright/test';
import { createServer, type ViteDevServer } from 'vite';
import reference from '../../reference/ant-design-picker-editor-options-reference.json'
  with { type: 'json' };
import { expect, test } from '../test';

const fixture = '/select-components-hydration.html';
const client = '/picker-editor-options.client.ts';
const outside = '<button id="outside" type="button">Outside</button>';

test.use({ locale: 'en-US', timezoneId: 'UTC' });

/** Reads the actual native attributes and the focus callbacks delivered by the picker. */
function readFrame(page: Page) {
  return page.evaluate(() => {
    const editors = [...document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(
      '#editors input, #editors textarea'
    )];
    const focused = document.activeElement;
    return {
      focus: focused?.id === 'outside' ? 'outside' : editors.findIndex(editor => editor === focused),
      editors: editors.map(editor => ({
        tag: editor.localName,
        disabled: editor.disabled,
        tabIndex: editor.getAttribute('tabindex'),
        autoComplete: editor.getAttribute('autocomplete'),
        autoFocus: editor.hasAttribute('autofocus')
      })),
      events: JSON.parse(document.getElementById('events')?.textContent ?? '[]')
    };
  });
}

/** Focus an element that existed before the picker was mounted. */
async function open(page: Page, profile: string, extra = '') {
  await page.goto(fixture + '?profile=' + profile + extra);
  await page.evaluate(markup => document.body.insertAdjacentHTML('afterbegin', markup), outside);
  await page.locator('#outside').focus();
  await page.addScriptTag({ type: 'module', url: client });
}

/** The native multiple editor is accessible and keeps its existing autocomplete policy. */
function multipleFrame(frame: typeof reference.samples[number]['mount']) {
  return {
    ...frame,
    editors: frame.editors.map(editor => ({ ...editor, autoComplete: 'off' }))
  };
}

for (const { profile, mount, update } of reference.samples) {
  test(`Picker editor options match the pinned React behavior for ${profile.id}`, async ({ page }) => {
    await open(page, profile.id);
    const initial = profile.multiple
      ? { ...multipleFrame(mount), focus: 0, events: [['focus', null]] }
      : mount;
    await expect.poll(() => readFrame(page)).toEqual(initial);
    await expect(page.locator('[role="combobox"][aria-expanded="true"]')).toHaveCount(0);

    await page.locator('#outside').focus();
    await page.locator('#update').dispatchEvent('click');

    await expect.poll(() => readFrame(page)).toEqual(profile.multiple ? multipleFrame(update) : update);
  });
}

test('Native attributes take precedence over the camel-case picker options', async ({ page }) => {
  await open(page, 'date', '&native');

  await expect(page.locator('#outside')).toBeFocused();
  await expect(page.locator('#start')).toHaveAttribute('tabindex', '0');
  await expect(page.locator('#start')).toHaveAttribute('autocomplete', 'off');
  await expect(page.locator('#start')).not.toHaveAttribute('autofocus');
  await expect(page.locator('#events')).toHaveText('[]');
});

test('The generated range picker focuses the first enabled endpoint', async ({ page }) => {
  await open(page, 'range-disabled-start', '&generated');

  await expect(page.locator('#end')).toBeFocused();
  await expect(page.locator('#start')).toBeDisabled();
  await expect(page.locator('#events')).toHaveText('[["focus","end"]]');
});

test('Hydration preserves focused and unfocused server editors with autofocus', async ({ page }) => {
  const cacheDir = await mkdtemp(join(tmpdir(), 'antd-picker-editor-options-'));
  let server: ViteDevServer | undefined;

  try {
    server = await createServer({
      configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
      server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
      appType: 'custom', cacheDir
    });
    const path = fileURLToPath(new URL('../fixtures/picker-editor-options.server.ts', import.meta.url));
    const { renderPickerEditorOptions } = await server.ssrLoadModule(path);

    const profiles = ['range-disabled-start', 'range-custom'];
    for (const id of profiles) {
      const sample = reference.samples.find(item => item.profile.id === id);
      if (!sample) {
        throw new Error('Missing picker editor options hydration profile ' + id);
      }
      const { head, body } = renderPickerEditorOptions(sample.profile);
      await page.goto(fixture + '?profile=' + id + '&hydrate');
      await page.locator('#root').evaluate((root, serverMarkup) => {
        document.head.insertAdjacentHTML('beforeend', serverMarkup.head);
        document.body.insertAdjacentHTML('afterbegin', serverMarkup.outside);
        root.innerHTML = serverMarkup.body;
      }, { head, body, outside });
      const editor = page.locator('#editors [autofocus]');
      await expect(editor).toHaveCount(1);
      await expect(editor).toBeFocused();
      const original = await editor.elementHandle();
      const expectedFocus = id === 'range-custom' ? page.locator('#outside') : editor;
      await expectedFocus.focus();

      await page.addScriptTag({ type: 'module', url: client });

      await expect(page.locator('#root')).toHaveAttribute('data-hydrated', 'true');
      await expect(expectedFocus).toBeFocused();
      await expect(page.locator('#events')).toHaveText('[]');
      expect(await editor.evaluate((node, previous) => node === previous, original)).toBe(true);
    }
  }
  finally {
    await server?.close();
    await rm(cacheDir, { recursive: true, force: true });
  }
});
