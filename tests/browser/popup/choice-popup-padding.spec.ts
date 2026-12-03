import observation from '../../reference/ant-design-choice-popup-padding-observation.json'
  with { type: 'json' };
import { expect, test } from '../test';
import { observePopupPadding, paddingFields, paddingProfiles } from './choice-popup-padding-driver';

test.use({
  viewport: observation.reference.viewport,
  locale: observation.reference.locale,
  timezoneId: observation.reference.timeZone,
  reducedMotion: 'reduce'
});

for (const field of paddingFields) {
  for (const profile of paddingProfiles) {
    test(`${field} matches the React popup padding boundary for ${profile}`, async ({ page }) => {
      await page.goto('/choice-popup-padding.html?' + new URLSearchParams({ field, profile }));

      const result = await observePopupPadding(page, profile);

      expect(result).toEqual(observation.cases[field][profile]);
    });
  }
}
