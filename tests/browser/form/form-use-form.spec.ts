import type { Page } from '@playwright/test';
import { test, expect } from '../test';
import reference from '../../reference/ant-design-form-use-form-reference.json' with { type: 'json' };

/** Checks the two mounted stores and the latest submitted value. */
async function checkState(page: Page, state: keyof typeof reference.browser) {
  const expected = reference.browser[state];

  await expect(page.getByLabel('First name')).toHaveValue(expected.first);
  await expect(page.getByLabel('Second name')).toHaveValue(expected.second);
  await expect(page.locator('[data-use-form="submitted"]')).toHaveText(expected.submitted);
}

test('Form.useForm reuses an attached model and keeps other forms isolated', async ({ page }) => {
  await page.goto('/?fixture=form-use-form');

  await expect(page.locator('[data-use-form="api"]')).toHaveText(JSON.stringify(reference.api));
  await checkState(page, 'initial');

  await page.getByRole('button', { name: 'Write through reused model' }).click();

  await checkState(page, 'written');

  await page.getByRole('button', { name: 'Submit reused model' }).click();

  await checkState(page, 'submitted');

  await page.getByRole('button', { name: 'Reset reused model' }).click();

  await checkState(page, 'reset');
});
