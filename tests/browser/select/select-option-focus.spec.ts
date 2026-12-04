import { expect, test } from '../test';
import {
  selectOptionFocusModes, selectOptionFocusTargets
} from '../fixtures/select-option-focus-cases';
import reference from '../fixtures/ant-design-select-option-focus-reference.json' with { type: 'json' };
import { observeSelectOptionFocus } from './select-option-focus-driver';

const profiles = selectOptionFocusModes.flatMap(mode =>
  selectOptionFocusTargets.map(focus => ({ mode, focus })));

for (const { mode, focus } of profiles) {
  test(`Select ${mode} retains ${focus} focus on pointer selection`, async ({ page }) => {
    await page.goto('/?fixture=select-open');
    await page.getByRole('combobox', { name: 'Open sample', exact: true })
      .selectOption(`pointer-focus-${mode}`);

    const observed = await observeSelectOptionFocus(page, focus);

    expect(observed).toEqual(reference.cases[`${mode}-${focus}`]);
  });
}

test('Select restores editor focus when the focused native option closes the list', async ({ page }) => {
  await page.goto('/?fixture=select-open');
  await page.getByRole('combobox', { name: 'Open sample', exact: true }).selectOption('bound-default');
  const editor = page.getByRole('combobox', { name: 'Open choice', exact: true });
  const option = page.locator('.ant-select-dropdown .ant-select-item-option')
    .filter({ hasText: 'Alpha' });
  await option.focus();
  await expect(option).toBeFocused();

  await option.press('Enter');

  await expect(editor).toBeFocused();
  await expect(editor).toHaveAttribute('aria-expanded', 'false');
});
