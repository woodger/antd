import observation from '../../reference/ant-design-choice-popup-content-observation.json'
  with { type: 'json' };
import { expect, test } from '../test';
import {
  contentFields, contentProfiles, observePopupContent, observeReplacementKeyboard, type ContentField, type ContentProfile
} from './choice-popup-content-driver';

test.use({
  viewport: observation.reference.viewport,
  locale: observation.reference.locale,
  timezoneId: observation.reference.timeZone,
  reducedMotion: 'reduce'
});
const cases: Record<ContentField, Partial<Record<ContentProfile, unknown>>> = observation.cases;

/** Compares the public callback order and focus state to the measured React behavior. */
function replay(profile: ContentProfile) {
  for (const field of contentFields) {
    if (field === 'auto-complete' && profile === 'multiple-button') {
      continue;
    }
    test(`${field} matches authored popup focus and clicks for ${profile}`, async ({ page }) => {
      const expected = cases[field][profile];
      if (!expected) throw new Error(`Missing the React capture for ${field}/${profile}`);
      await page.goto('/choice-popup-content.html?' + new URLSearchParams({ field, profile }));

      const actual = await observePopupContent(page, profile);

      expect(actual).toEqual(expected);
    });
  }
}

for (const profile of contentProfiles) {
  if (profile !== 'touch-button') replay(profile);
}
test.describe('touch', () => {
  test.use({ hasTouch: true });
  replay('touch-button');
});

test('Cascader keyboard actions require a rendered menu', async ({ page }) => {
  await page.goto('/choice-popup-content.html?field=cascader&profile=replacement');

  expect(await observeReplacementKeyboard(page)).toEqual(observation.keyboardReplacement);
  const editor = page.getByRole('combobox');
  expect(await editor.getAttribute('aria-controls')).toBeNull();
  expect(await editor.getAttribute('aria-activedescendant')).toBeNull();

  await editor.press('Escape');

  await expect(editor).toHaveAttribute('aria-expanded', 'false');
  await expect(editor).toBeFocused();
});
