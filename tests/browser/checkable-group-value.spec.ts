import reference from '../reference/ant-design-checkable-group-value.json' with { type: 'json' };
import { expect, test } from './test';
import { checkableGroupValueProfiles, observeCheckableGroupValue } from './checkable-group-value-driver';

const { viewport, locale, timeZone } = reference.reference;
test.use({ viewport, locale, timezoneId: timeZone, reducedMotion: 'reduce' });

for (const profile of checkableGroupValueProfiles) {
  test(`${profile.id} matches the React selection and FormData across value ownership`, async ({ page }) => {
    const cases: Record<string, unknown> = reference.cases;
    const expected = cases[profile.id];
    expect(expected).toBeDefined();
    await page.goto(`/select-components-hydration.html?profile=${profile.id}`);
    await page.addScriptTag({ type: 'module', url: '/checkable-group-value.client.ts' });

    expect(await observeCheckableGroupValue(page, profile)).toEqual(expected);
  });
}

for (const family of ['checkbox', 'radio'] as const) {
  test(`${family} resets to its captured default after control is released`, async ({ page }) => {
    await page.goto(`/select-components-hydration.html?profile=${family}-options-owned`);
    await page.addScriptTag({ type: 'module', url: '/checkable-group-value.client.ts' });
    const zero = page.getByRole(family, { name: 'Numeric zero', exact: true });
    const falseValue = page.getByRole(family, { name: 'Boolean false', exact: true });
    const reset = page.getByRole('button', { name: 'Reset group form' });
    await expect(falseValue).toBeChecked();

    await reset.click();

    await expect(falseValue).toBeChecked();
    await expect(zero).not.toBeChecked();
    await page.getByLabel('Selection owner').selectOption('local');
    await expect(falseValue).not.toBeChecked();
    await expect(zero).not.toBeChecked();

    await reset.click();

    await expect(zero).toBeChecked();
    await expect(page.locator('#choice-owner-events')).toHaveText('[]');
  });

  test(`${family} keeps its default when a binding declines from undefined`, async ({ page }) => {
    await page.goto(`/select-components-hydration.html?profile=${family}-options-local&refuse`);
    await page.addScriptTag({ type: 'module', url: '/checkable-group-value.client.ts' });
    const zero = page.getByRole(family, { name: 'Numeric zero', exact: true });
    const third = page.getByRole(family, { name: 'Third choice', exact: true });
    const request = family === 'checkbox' ? [0, 'third'] : 'third';
    await expect(zero).toBeChecked();

    await third.click();

    await expect(zero).toBeChecked();
    await expect(third).not.toBeChecked();
    await expect(page.locator('#choice-owner-requests')).toHaveText(JSON.stringify([request]));
    await expect(page.locator('#choice-owner-events')).toHaveText(JSON.stringify([request]));
  });
}
