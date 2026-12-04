import { expect, test } from '../test';
import {
  buttonSpacingProfiles, buttonSpacingStates, readButtonSpacing
} from '../fixtures/button-spacing-cases';
import source from '../../reference/ant-design-button-spacing-reference.json' with { type: 'json' };

for (const profile of buttonSpacingProfiles) {
  test(`Button spaces one composed caption on ${profile.id}`, async ({ page }) => {
    await page.goto(`/?fixture=button-spacing&profile=${profile.id}`);

    const action = page.locator('#spacing-action');
    const first = action.locator('[data-spacing-part="first"]');
    const last = action.locator('[data-spacing-part="last"]');
    const advance = page.locator('#spacing-next');
    const readState = () => action.evaluate(readButtonSpacing, profile.prefix);
    await action.focus();
    const originalAction = await action.elementHandle();
    const originalLast = await last.elementHandle();
    const expected: Record<string, unknown> = source.cases[profile.id];
    expect(Object.keys(expected)).toEqual(buttonSpacingStates.map(state => state.id));

    for (const [index, state] of buttonSpacingStates.entries()) {
      if (index) await advance.dispatchEvent('click');

      await expect(action).toHaveAttribute('data-spacing-phase', state.id);
      await expect.poll(readState, { message: state.id }).toEqual(expected[state.id]);
      expect(await action.evaluate((node, original) => node === original, originalAction))
        .toBe(true);

      if (state.id === 'longer' || state.id === 'restored') {
        expect(await last.evaluate((node, original) => node === original, originalLast)).toBe(true);
        await expect(first).toHaveText('确');
        await expect(action).toBeFocused();
      }
    }

    await action.focus();
    await page.keyboard.press('Enter');

    await expect(page.getByLabel('Caption clicks')).toHaveText('1');
    if (profile.link) await expect(page).toHaveURL(/#details$/);
  });
}
