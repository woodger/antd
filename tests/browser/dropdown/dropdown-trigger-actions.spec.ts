import { expect, test } from '../test';
import reference from '../fixtures/ant-design-dropdown-trigger-actions-reference.json'
  with { type: 'json' };
import { dropdownActionNames, observeDropdownActions } from './dropdown-trigger-actions-driver';

test.use({
  viewport: reference.reference.viewport,
  locale: reference.reference.locale,
  timezoneId: reference.reference.timeZone,
  reducedMotion: 'reduce'
});

for (const profile of dropdownActionNames) {
  test.describe(profile, () => {
    test.use({ hasTouch: profile.startsWith('touch-') });

    test(`Dropdown matches the source trigger actions for ${profile}`, async ({ page }) => {
      await page.goto(`/select-components-hydration.html?profile=${profile}`);
      await page.addScriptTag({ type: 'module', url: '/dropdown-trigger-actions.client.ts' });

      const frames = await observeDropdownActions(page, profile);
      // Keep the native focus return when the delayed close removes the focused popup.
      const expected = profile === 'focus-delays' ? reference.cases[profile].map(frame =>
        frame.step === 'settle-blur' ? { ...frame, focus: 'dropdown-action-trigger' } : frame
      ) : reference.cases[profile];
      expect(frames).toEqual(expected);
    });
  });
}
