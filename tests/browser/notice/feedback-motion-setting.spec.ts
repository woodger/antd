import reference from '../../reference/ant-design-feedback-motion-setting-reference.json'
  with { type: 'json' };
import { expect, test } from '../test';
import {
  feedbackMotionProfiles, observeFeedbackMotionSetting
} from './feedback-motion-setting-driver';

const { viewport, locale, timeZone } = reference.reference;
test.use({ viewport, locale, timezoneId: timeZone, reducedMotion: 'no-preference' });

type Cycle = typeof reference.cases.default.initial;

/** Native Alert reports removal once per close, including a close without animation. */
function nativeCycle(source: Cycle) {
  return {
    ...source,
    alertEvents: source.alertEvents.flatMap(event => event === 'close' ? ['close', 'after:removed'] : [])
  };
}

for (const profile of feedbackMotionProfiles) {
  test(`honors the provider motion setting for feedback and Segmented in ${profile}`,
    async ({ page }) => {
      await page.goto(`/select-components-hydration.html?profile=${profile}`);
      await page.addScriptTag({ type: 'module', url: '/feedback-motion-setting.client.ts' });

      const { initial, enabled, disabledAgain } = reference.cases[profile];
      expect(await observeFeedbackMotionSetting(page)).toEqual({
        initial: nativeCycle(initial), enabled: nativeCycle(enabled), disabledAgain: nativeCycle(disabledAgain)
      });
    });
}
