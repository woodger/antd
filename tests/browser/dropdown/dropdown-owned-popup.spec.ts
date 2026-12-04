import { expect, test } from '../test';
import { dropdownOwnedPopupCases } from '../fixtures/dropdown-owned-popup-cases';
import reference from '../fixtures/ant-design-dropdown-owned-popup-reference.json' with { type: 'json' };
import { observeDropdownOwnedPopup } from './dropdown-owned-popup-driver';

test.use({ viewport: { width: 1200, height: 1000 } });

for (const profile of dropdownOwnedPopupCases) {
  test(`Dropdown follows the original portal boundary for ${profile.id}`, async ({ page }) => {
    await page.goto('/?fixture=dropdown-owned-popup&sample=' + profile.id);

    const observed = await observeDropdownOwnedPopup(page, profile);

    expect(observed).toEqual(reference.cases[profile.id]);
  });
}
