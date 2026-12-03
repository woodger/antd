import registry from '../../porting-registry';
import observation from '../../reference/ant-design-menu-keyboard-focus-observation.json'
  with { type: 'json' };
import { expect, test } from '../test';
import { menuKeyboardFocusCases, observeMenuKeyboardFocus } from './menu-keyboard-focus-driver';

const { viewport, locale, timeZone: timezoneId } = observation.reference;
test.use({ viewport, locale, timezoneId });

const cases: Record<string, unknown> = observation.cases;
for (const profile of menuKeyboardFocusCases) {
  test(`preserves the keyboard focus request for ${profile.id}`, async ({ page }) => {
    const { version, revision } = registry.upstream;
    expect(observation.reference).toMatchObject({ version, revision });
    await page.goto(`/?fixture=menu-keyboard-focus&profile=${profile.id}`);

    const result = await observeMenuKeyboardFocus(page, profile);

    expect(result).toEqual(cases[profile.id]);
  });
}
