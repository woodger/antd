import registry from '../../porting-registry';
import reference from '../../reference/ant-design-typography-tooltip-focus-reference.json'
  with { type: 'json' };
import { expect, test } from '../test';
import {
  observeTypographyTooltipFocus, typographyTooltipFocusProfiles, type TypographyTooltipFocusCase
} from './typography-tooltip-focus-driver';

const { viewport, locale, timeZone } = reference.reference;
test.use({ viewport, locale, timezoneId: timeZone, reducedMotion: 'reduce' });

for (const [name, profile] of Object.entries(typographyTooltipFocusProfiles)) {
  test(`Typography Tooltip matches focus trigger behavior in ${name}`, async ({ page }) => {
    expect(reference.reference).toMatchObject({
      version: registry.upstream.version, revision: registry.upstream.revision, repeat: 2
    });
    await page.goto(`/select-components-hydration.html?profile=${name}`);
    await page.addScriptTag({ type: 'module', url: '/typography-tooltip-focus.client.ts' });

    const frames = await observeTypographyTooltipFocus(page, profile);
    expect(frames).toEqual(reference.cases[name as TypographyTooltipFocusCase]);
  });
}
