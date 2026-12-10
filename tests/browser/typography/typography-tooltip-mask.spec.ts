import reference from '../../reference/ant-design-typography-tooltip-mask-reference.json'
  with { type: 'json' };
import registry from '../../porting-registry';
import { expect, test } from '../test';
import { popupMaskCss } from '../popup/popup-mask-driver';
import {
  observeTypographyTooltipMask, typographyTooltipMaskProfiles
} from './typography-tooltip-mask-driver';

const { viewport, locale, timeZone } = reference.reference;
test.use({ viewport, locale, timezoneId: timeZone });

for (const profile of typographyTooltipMaskProfiles) {
  test(`${profile.id} dismisses the ellipsis tooltip as in Ant Design`, async ({ page }) => {
    expect(reference.reference).toMatchObject({
      version: registry.upstream.version,
      revision: registry.upstream.revision,
      repeat: 2
    });
    await page.goto(`/select-components-hydration.html?profile=${profile.id}`);
    await page.addStyleTag({ content: popupMaskCss });
    await page.addScriptTag({ type: 'module', url: '/typography-tooltip-mask.client.ts' });

    const actual = await observeTypographyTooltipMask(page, profile);
    expect(actual).toEqual(reference.cases[profile.id]);
  });
}
