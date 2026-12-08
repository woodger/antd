import type { Page } from '@playwright/test';
import reference from '../../reference/ant-design-path-remove-icons-reference.json' with { type: 'json' };
import { test, expect } from '../test';

test.use({ viewport: reference.reference.viewport, locale: 'en-US' });

/** Measures the tag glyph and its fallback classes without comparing the native button to a span. */
function readTags(page: Page) {
  return page.evaluate(() => Array.from(document.querySelectorAll('[data-path-owner]'), owner => ({
    owner: owner.getAttribute('data-path-owner'),
    custom: owner.querySelectorAll('[data-path-custom]').length,
    remove: Array.from(owner.querySelectorAll('.ant-select-selection-item-remove'), button => ({
      label: button.parentElement?.querySelector('.ant-select-selection-item-content')
        ?.textContent ?? '',
      text: button.textContent.trim(),
      builtin: Boolean(button.querySelector('svg[aria-hidden="true"] path[d="m6 6 12 12M6 18 18 6"]')),
      authored: Boolean(button.querySelector('[data-path-remove-authored]')),
      fallback: Boolean(button.querySelector('.ant-select-selection-item-remove-icon.probe-remove-icon'))
    }))
  })));
}

for (const source of reference.cases) {
  test('Cascader and TreeSelect resolve tag remove icons for ' + source.profile, async ({ page }) => {
    await page.goto('/?fixture=path-remove-icons&profile=' + source.profile);
    const readCalls = page.getByRole('button', { name: 'Read calls' });
    const calls = page.locator('[data-path-calls]');
    await expect.poll(() => readTags(page)).toEqual(source.dom);
    await readCalls.dispatchEvent('click');
    await expect(calls).toHaveText(JSON.stringify(source.calls));
    const live = source.live;
    if (!live) {
      return;
    }

    const field = page.locator('[data-path-owner="cascader"]');
    const editor = field.getByRole('combobox');
    const remove = field.getByRole('button', { name: 'Remove Alpha', exact: true });
    const originalEditor = await editor.elementHandle();
    const originalRemove = await remove.elementHandle();
    await editor.fill('Be');
    await page.getByRole('button', { name: 'Update icons' }).dispatchEvent('click');

    await expect.poll(() => readTags(page)).toEqual(live.updated);
    await expect(editor).toBeFocused();
    await expect(editor).toHaveValue(live.retained.draft);
    expect(await editor.evaluate((node, previous) => node === previous, originalEditor))
      .toBe(live.retained.sameEditor);
    expect(await remove.evaluate((node, previous) => node === previous, originalRemove))
      .toBe(live.sameRemove);

    await remove.click();
    await page.locator('[data-path-owner="tree-select"]')
      .getByRole('button', { name: 'Remove Alpha', exact: true }).click();

    await expect.poll(() => readTags(page)).toEqual(live.after);
    await readCalls.dispatchEvent('click');
    await expect(calls).toHaveText(JSON.stringify(live.calls));
    await expect(page.locator('[data-path-events]')).toHaveText(JSON.stringify(live.events));
  });
}
