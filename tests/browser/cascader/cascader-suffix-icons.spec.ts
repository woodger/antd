import type { Locator } from '@playwright/test';
import reference from '../../reference/ant-design-cascader-suffix-icons-reference.json'
  with { type: 'json' };
import { test, expect } from '../test';

test.use({ viewport: reference.reference.viewport, locale: 'en-US' });

/** Distinguishes an empty suffix from an absent suffix and reads the connected input state. */
function readField(root: Locator) {
  return root.evaluate(control => {
    const suffix = control.querySelector('.ant-select-suffix');
    const input = control.querySelector<HTMLInputElement>('[role="combobox"]');
    return {
      arrow: control.classList.contains('ant-select-show-arrow'),
      suffix: suffix ? suffix.textContent.trim() : null,
      loading: Boolean(suffix?.classList.contains('ant-select-suffix-loading')),
      open: input?.getAttribute('aria-expanded') === 'true',
      value: input?.value,
      focused: document.activeElement === input
    };
  });
}

for (const source of reference.cases) {
  test('Cascader resolves the measured suffix icons for ' + source.profile.id, async ({ page }) => {
    await page.goto('/?fixture=cascader-suffix-icons&profile=' + source.profile.id);
    const root = page.locator('.suffix-probe');
    const editor = root.getByRole('combobox');
    await expect.poll(() => readField(root)).toEqual(source.closed);

    await editor.click();

    await expect.poll(() => readField(root)).toEqual(source.opened);
    if (!source.live) return;

    const initial = await editor.elementHandle();
    const suffix = root.locator('.ant-select-suffix');
    const initialSuffix = await suffix.elementHandle();
    await editor.fill('Al');
    await page.getByRole('menuitemcheckbox', { name: /^Al/ }).waitFor({ state: 'visible' });

    await page.getByRole('button', { name: 'Suppress search icon' }).dispatchEvent('click');

    await expect.poll(() => readField(root)).toEqual(source.live.suppressed);
    expect(await suffix.evaluate((node, before) => node === before, initialSuffix)).toBe(true);
    await page.getByRole('button', { name: 'Restore search icon' }).dispatchEvent('click');

    await expect.poll(() => readField(root)).toEqual(source.live.restored);
    expect(await editor.evaluate((node, before) => node === before, initial)).toBe(source.live.sameEditor);
    expect(await suffix.evaluate((node, before) => node === before, initialSuffix)).toBe(true);
  });
}
