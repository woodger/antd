import { mkdtemp, rm } from 'node:fs/promises';
import { createServer as createHttpServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Page } from '@playwright/test';
import { createServer, type ViteDevServer } from 'vite';
import reference from '../../reference/ant-design-picker-field-format-reference.json'
  with { type: 'json' };
import { expect, test } from '../test';

const fixture = '/select-components-hydration.html';
const client = '/picker-field-format.client.ts';

test.use({ locale: 'en-US', timezoneId: 'UTC', viewport: reference.reference.viewport });
test.beforeEach(async ({ page }) => {
  const now = new Date(reference.reference.initial);
  await page.clock.setFixedTime(now);
});

/** Reads the active editor format instead of relying on component internals. */
function readFields(page: Page) {
  return page.locator('#format-fields').evaluate(host =>
    Array.from(host.querySelectorAll('input'), editor => ({
      size: editor.getAttribute('size'), readOnly: editor.readOnly, text: editor.value
    }))
  );
}

for (const { profile, initial, update, edited } of reference.samples) {
  test(`Picker editor format matches the pinned React behavior for ${profile.id}`, async ({ page }) => {
    await page.goto(fixture + '?profile=' + profile.id);
    await page.addScriptTag({ type: 'module', url: client });

    await expect.poll(() => readFields(page)).toEqual(initial);
    if (profile.edit) {
      for (const { endpoint, text } of profile.edit) {
        const editor = page.locator(`#format-${endpoint}`);
        await editor.fill(text);
        await expect(editor).not.toHaveAttribute('aria-invalid', 'true');
        await editor.press('Enter');
      }

      expect(edited).toHaveLength(1);
      await expect(page.locator('#format-changes')).toHaveText(JSON.stringify(edited));
    }
    if (!update) return;

    const editor = page.locator('#format-start');
    const original = await editor.elementHandle();
    const previousWidth = await editor.evaluate(node => node.getBoundingClientRect().width);
    await editor.focus();
    if (initial[0].readOnly) {
      await page.keyboard.press('End');
      await page.keyboard.press('1');
      await expect.poll(() => readFields(page)).toEqual(initial);
    }

    await page.locator('#format-update').dispatchEvent('click');

    await expect.poll(() => readFields(page)).toEqual(update.fields);
    const sizeChange = Math.sign(Number(update.fields[0].size) - Number(initial[0].size));
    await expect.poll(() => editor.evaluate((node, previous) => (
      Math.sign(node.getBoundingClientRect().width - previous)
    ), previousWidth)).toBe(sizeChange);
    await expect(editor).toBeFocused();
    expect(await editor.evaluate((node, before) => node === before, original)).toBe(update.sameEditor);
    await expect(page.locator('#format-events')).toHaveText(JSON.stringify(update.events));
    await original?.dispose();
  });
}

test('Hydration keeps the formatted range inputs and preserves focus and selection', async ({ page }) => {
  const sample = reference.samples.find(item => item.profile.id === 'range-first-function');
  if (!sample?.update) {
    throw new Error('Missing the formatted range hydration profile');
  }

  const cacheDir = await mkdtemp(join(tmpdir(), 'antd-picker-field-format-'));
  let server: ViteDevServer | undefined;
  try {
    server = await createServer({
      configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
      server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
      appType: 'custom', cacheDir
    });
    const path = fileURLToPath(new URL('../fixtures/picker-field-format.server.ts', import.meta.url));
    const { renderPickerFieldFormat } = await server.ssrLoadModule(path);
    const { head, body } = renderPickerFieldFormat(sample.profile);

    await page.goto(fixture + '?profile=' + sample.profile.id + '&hydrate');
    await page.locator('#root').evaluate((root, { head, body }) => {
      document.head.insertAdjacentHTML('beforeend', head);
      root.innerHTML = body;
    }, { head, body });
    const start = page.locator('#format-start');
    const end = page.locator('#format-end');
    const originalStart = await start.elementHandle();
    const originalEnd = await end.elementHandle();
    await end.focus();
    await end.evaluate((input: HTMLInputElement) => input.setSelectionRange(1, 4));

    await page.addScriptTag({ type: 'module', url: client });

    await expect(page.locator('#root')).toHaveAttribute('data-hydrated', 'true');
    await expect.poll(() => readFields(page)).toEqual(sample.server);
    await expect(end).toBeFocused();
    expect(await end.evaluate((input: HTMLInputElement) => [input.selectionStart, input.selectionEnd]))
      .toEqual([1, 4]);
    expect(await start.evaluate((node, before) => node === before, originalStart)).toBe(true);
    expect(await end.evaluate((node, before) => node === before, originalEnd)).toBe(true);

    await page.locator('#format-update').dispatchEvent('click');

    await expect.poll(() => readFields(page)).toEqual(sample.update.fields);
    await expect(end).toBeFocused();
    await expect(page.locator('#format-events')).toHaveText('[]');
    await originalStart?.dispose();
    await originalEnd?.dispose();
  }
  finally {
    await server?.close();
    await rm(cacheDir, { recursive: true, force: true });
  }
});
