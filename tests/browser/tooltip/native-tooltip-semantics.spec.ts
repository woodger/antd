import reference from '../../reference/ant-design-native-tooltip-semantics.json' with { type: 'json' };
import { expect, test } from '../test';
import { nativeTooltipProfiles, observeNativeTooltipSemantics } from './native-tooltip-semantics-driver';

const { viewport, locale, timeZone } = reference.reference;
test.use({ viewport, locale, timezoneId: timeZone, reducedMotion: 'reduce' });

for (const profile of nativeTooltipProfiles) {
  test(`${profile} prepares Tooltip semantics before opening`, async ({ page }) => {
    await page.goto('/select-components-hydration.html?profile=' + profile);
    await page.addScriptTag({ type: 'module', url: '/native-tooltip-semantics.client.ts' });
    const actual = await observeNativeTooltipSemantics(page, profile);

    expect(actual).toEqual(reference.browser[profile]);
  });
}
