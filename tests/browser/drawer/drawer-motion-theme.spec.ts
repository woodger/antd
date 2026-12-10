import reference from '../../reference/ant-design-drawer-motion-theme-reference.json'
  with { type: 'json' };
import { expect, test } from '../test';
import { drawerMotionThemeProfiles, observeDrawerMotionTheme } from './drawer-motion-theme-driver';

const { viewport, locale, timeZone } = reference.reference;
test.use({ viewport, locale, timezoneId: timeZone, reducedMotion: 'no-preference' });

for (const profile of drawerMotionThemeProfiles) {
  test(`Drawer panel and mask honor theme motion in ${profile}`, async ({ page }) => {
    await page.goto(`/select-components-hydration.html?profile=${profile}`);
    await page.addScriptTag({ type: 'module', url: '/drawer-motion-theme.client.ts' });

    expect(await observeDrawerMotionTheme(page)).toEqual(reference.cases[profile]);
  });
}
