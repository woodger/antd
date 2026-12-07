import registry from '../../porting-registry';
import reference from '../../reference/ant-design-typography-icon-prefix.json' with { type: 'json' };
import { expect, test } from '../test';
import { observeTypographyIconPrefix, typographyIconProfiles } from './typography-icon-prefix-driver';

const { viewport, locale, timeZone: timezoneId } = reference.reference;
test.use({ viewport, locale, timezoneId });

for (const profile of typographyIconProfiles) {
  test(`Typography icons follow their namespace with ${profile.id} component prefixes`, async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    expect(reference.reference).toMatchObject({
      version: registry.upstream.version, revision: registry.upstream.revision
    });

    await page.goto(`/?fixture=typography-icon-prefix&profile=${profile.id}`);
    await expect(page.locator('#authored [data-authored-icon]')).toHaveCount(2);
    const result = await observeTypographyIconPrefix(page);

    expect(result).toEqual(reference.cases[profile.id]);
  });
}

for (const styles of ['runtime', 'prebuilt']) {
  test(`Typography keeps reduced-motion loading speed with ${styles} styles`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(`/?fixture=typography-icon-prefix&styles=${styles}`);
    await page.getByRole('button', { name: 'Copy draft', exact: true }).click();
    const spinner = page.locator('#copy .glyph-spin');

    await expect(spinner).toBeVisible();
    const durations = await spinner.evaluate(node => node.getAnimations({ subtree: true })
      .flatMap(animation => animation instanceof CSSAnimation && animation.playState === 'running'
        ? [animation.effect?.getTiming().duration] : []));
    expect(durations).toEqual([2000]);
  });
}
