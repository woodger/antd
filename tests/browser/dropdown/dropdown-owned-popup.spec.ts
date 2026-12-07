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

test.describe('Dropdown touch input', () => {
  test.use({ hasTouch: true });

  test('zero-delay hover toggles once per tap and still responds to a mouse', async ({ page }) => {
    await page.goto('/?fixture=dropdown-owned-popup&sample=return-from-child');
    const trigger = page.locator('#owned-trigger');
    const panel = page.locator('.owned-dropdown');
    const requests = page.locator('#owned-requests');

    await trigger.tap();

    await expect(panel).toBeVisible();
    await expect(requests).toHaveText('[[true,"trigger"]]');

    await trigger.tap();

    await expect(panel).toBeHidden();
    await expect(requests).toHaveText('[[true,"trigger"],[false,"trigger"]]');

    await page.mouse.move(1100, 900);
    await trigger.hover();

    await expect(panel).toBeVisible();
    await expect(requests).toHaveText('[[true,"trigger"],[false,"trigger"],[true,"trigger"]]');

    await page.mouse.move(1100, 900);

    await expect(panel).toBeHidden();
    await expect(requests)
      .toHaveText('[[true,"trigger"],[false,"trigger"],[true,"trigger"],[false,"trigger"]]');
  });

  for (const sample of ['return-from-child-with-rejection', 'hover-shared-shadow']) {
    test(`touch sends one close request per dismissal action for ${sample}`, async ({ page }) => {
      await page.goto('/?fixture=dropdown-owned-popup&sample=' + sample);
      await page.locator('#owned-open').dispatchEvent('click');
      const trigger = page.locator('#owned-trigger');
      const panel = page.locator('.owned-dropdown');
      const option = page.getByRole('option', { name: 'Beta', exact: true });
      const requests = page.locator('#owned-requests');
      const outside = page.locator('#owned-outside');

      await page.locator('#owned-inset').tap();
      await option.tap();

      await expect(panel).toBeVisible();
      await expect(page.locator('#owned-value')).toHaveText('b');
      await expect(requests).toHaveText('[]');

      await trigger.tap();

      await expect(panel).toBeVisible();
      await expect(requests).toHaveText('[[false,"trigger"]]');

      await option.tap();

      await expect(requests).toHaveText('[[false,"trigger"]]');

      await outside.tap();

      await expect(panel).toBeVisible();
      await expect(requests).toHaveText('[[false,"trigger"],[false,"trigger"]]');

      await option.hover();
      await outside.hover();

      await expect(panel).toBeVisible();
      await expect(requests).toHaveText('[[false,"trigger"],[false,"trigger"],[false,"trigger"]]');
    });
  }
});
