import reference from '../../reference/ant-design-overlay-focus-dismissal-reference.json'
  with { type: 'json' };
import registry from '../../porting-registry';
import { expect, test } from '../test';
import { observeOverlayFocusDismissal, overlayFocusDismissalProfiles }
  from './overlay-focus-dismissal-driver';

const { viewport, locale, timeZone } = reference.reference;
test.use({ viewport, locale, timezoneId: timeZone });

for (const profile of overlayFocusDismissalProfiles) {
  test(`${profile.id} dismisses according to the focused trigger's actions`, async ({ page }) => {
    expect(reference.reference).toMatchObject({
      version: registry.upstream.version,
      revision: registry.upstream.revision,
      repeat: 2
    });
    await page.goto(`/select-components-hydration.html?profile=${profile.id}`);
    await page.addScriptTag({ type: 'module', url: '/overlay-focus-dismissal.client.ts' });

    expect(await observeOverlayFocusDismissal(page, profile)).toEqual(reference.cases[profile.id]);
  });
}
