import reference from '../../reference/ant-design-layer-motion-duration-reference.json'
  with { type: 'json' };
import { expect, test } from '../test';
import { layerDurationProfiles, observeLayerDurations } from './layer-motion-duration-driver';

const { viewport, locale, timeZone } = reference.reference;
test.use({ viewport, locale, timezoneId: timeZone, reducedMotion: 'no-preference' });

for (const profile of layerDurationProfiles) {
  test(`Modal and the shared Tooltip resolve calculated ${profile} timing`, async ({ page }) => {
    await page.goto(`/select-components-hydration.html?profile=${profile}`);
    await page.addScriptTag({ type: 'module', url: '/layer-motion-duration.client.ts' });

    expect(await observeLayerDurations(page)).toEqual(reference.cases[profile]);
  });
}
