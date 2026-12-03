import registry from '../../porting-registry';
import reference from '../../reference/ant-design-float-button-icon-prefix.json' with { type: 'json' };
import { expect, test } from '../test';
import { floatIconProfiles, observeFloatIcons, renameFloatIcons } from './float-button-icon-prefix-driver';

const { viewport, locale, timeZone: timezoneId } = reference.reference;
test.use({ viewport, locale, timezoneId });

for (const profile of floatIconProfiles) {
  test(`FloatButton matches ${profile.id} icons through an open group and a scrolled target`, async ({ page }) => {
    expect(reference.reference).toMatchObject({
      version: registry.upstream.version, revision: registry.upstream.revision,
      profiles: floatIconProfiles
    });
    await page.goto(`/?fixture=float-button-icon-prefix&profile=${profile.id}`);

    const actual = await observeFloatIcons(page, profile.root);

    expect(actual).toEqual(reference.result);
  });
}

test('FloatButton isolates authored icons in siblings using the same component prefix', async ({ page }) => {
  await page.goto('/?fixture=float-button-icon-prefix&profile=local&sibling');
  await renameFloatIcons(page, 'glyph.ant-float-btn');
  const authored = page.getByRole('button', { name: 'Authored icon', exact: true });
  const active = page.locator('[data-float-icon-active]');
  const other = page.locator('[data-float-icon-other]');

  await expect(authored.locator('[data-float-authored]')).toHaveCSS('font-size', '27px');
  await expect(active).toHaveCSS('font-size', '27px');
  await expect(other).toHaveClass('glyph.ant-float-btn');
  await expect(other).toHaveCSS('font-size', '16px');
});
