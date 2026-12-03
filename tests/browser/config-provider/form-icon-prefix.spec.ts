import registry from '../../porting-registry';
import reference from '../../reference/ant-design-form-icon-prefix.json' with { type: 'json' };
import { expect, test } from '../test';
import { formIconProfiles, observeFormIcons } from './form-icon-prefix-driver';

const { viewport, locale, timeZone: timezoneId } = reference.reference;
test.use({ viewport, locale, timezoneId });

for (const profile of formIconProfiles) {
  test(`form icons inherit and update their own namespace with ${profile.id} prefixes`, async ({ page }) => {
    expect(reference.reference).toMatchObject({
      version: registry.upstream.version, revision: registry.upstream.revision
    });
    await page.goto(`/?fixture=form-icon-prefix&profile=${profile.id}`);
    const frames = await observeFormIcons(page);
    const expected = reference.cases[profile.id];

    // The documented native enterButton=true uses icon-only Button geometry.
    expect(frames).toEqual({ ...expected,
      buttonStyles: { ...expected.buttonStyles, 'search-loading': expected.buttonStyles['button-icon-only'] },
      updatedButtonStyles: { ...expected.updatedButtonStyles,
        'search-loading': expected.updatedButtonStyles['button-icon-only'] }
    });
    const authored = page.locator('.authored-icon');
    await expect(authored).toHaveCount(6);
    expect(await authored.evaluateAll(icons => icons.every(icon => icon.className === 'authored-icon')))
      .toBe(true);

    const buttonPrefix = `${profile.componentPrefix ?? 'ant'}-btn`;
    await expect(page.locator('#search-loading button')).toHaveClass(new RegExp(`\\b${buttonPrefix}\\b`));
    const spinners = page.locator('[data-form-icon-field] .moved-spin');
    await expect(spinners).toHaveCount(6);
    expect(await spinners.evaluateAll(icons => icons.every(icon => icon.getAnimations().some(animation =>
      animation instanceof CSSAnimation && animation.animationName === 'loadingCircle')))).toBe(true);
  });
}

test('built-in form spinners keep animating without runtime icon styles', async ({ page }) => {
  await page.goto('/?fixture=form-icon-prefix&styles=prebuilt');
  const spinners = page.locator('[data-form-icon-field] .glyph-spin');

  await expect(page.locator('style[data-ant-svelte-theme="icon-prefix:glyph"]')).toHaveCount(0);
  await expect(spinners).toHaveCount(6);
  expect(await spinners.evaluateAll(icons => icons.every(icon => icon.getAnimations().some(animation =>
    animation instanceof CSSAnimation && animation.playState === 'running')))).toBe(true);
});
