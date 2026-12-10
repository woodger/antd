import reference from '../../reference/ant-design-choice-disabled-focus-reference.json'
  with { type: 'json' };
import { expect, test } from '../test';
import { choiceDisabledFocusProfiles, observeChoiceDisabledFocus } from './choice-disabled-focus-driver';

const { viewport, locale, timeZone } = reference.reference;
test.use({ viewport, locale, timezoneId: timeZone, reducedMotion: 'reduce' });

for (const profile of choiceDisabledFocusProfiles) {
  test(`disabling the focused ${profile.id} preserves native blur and owner state`, async ({ page }) => {
    await page.goto(`/select-components-hydration.html?profile=${profile.id}`);
    await page.addScriptTag({ type: 'module', url: '/choice-disabled-focus.client.ts' });

    const frames = await observeChoiceDisabledFocus(page, profile);
    if ('tags' in profile) {
      // The source accepts the pending tag on disabling blur. The Svelte editor accepts it
      // on the next ordinary blur, once the field can be edited again.
      const source = reference.cases[profile.id];
      expect(frames).toEqual({
        ...source,
        disabled: { ...source.disabled, events: [] },
        ordinaryBlur: {
          ...source.ordinaryBlur,
          events: [['focus'], ['change', ['pending-tag']], ['blur']]
        }
      });
    }
    else {
      expect(frames).toEqual(reference.cases[profile.id]);
    }
  });
}
