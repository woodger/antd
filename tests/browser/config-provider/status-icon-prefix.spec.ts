import registry from '../../porting-registry';
import reference from '../../reference/ant-design-status-icon-prefix.json' with { type: 'json' };
import { expect, test } from '../test';
import { observeStatusIcons, statusIconProfiles } from './status-icon-prefix-driver';

const { viewport, locale, timeZone: timezoneId } = reference.reference;
test.use({ viewport, locale, timezoneId });

for (const profile of statusIconProfiles) {
  test(`status icons follow their own namespace with ${profile.id} component prefixes`, async ({ page }) => {
    expect(reference.reference).toMatchObject({
      version: registry.upstream.version, revision: registry.upstream.revision
    });
    await page.goto(`/?fixture=status-icon-prefix&profile=${profile.id}`);
    const frames = await observeStatusIcons(page);

    expect(frames).toEqual(reference.cases[profile.id]);
    const authored = page.locator('#authored .authored-icon');
    await expect(authored).toHaveCount(4);
    expect(await authored.evaluateAll(icons => icons.every(icon => icon.className === 'authored-icon')))
      .toBe(true);

    const prefix = profile.componentPrefix ?? 'ant';
    for (const [id, component] of [['alert-success', 'alert'], ['progress-tiny', 'progress'], ['result-success', 'result']]) {
      await expect(page.locator(`#${id} > div`).first()).toHaveClass(new RegExp(`\\b${prefix}-${component}\\b`));
    }
    await expect(page.locator('#result-exception svg')).toHaveCount(1);
    await expect(page.getByRole('tooltip', { name: 'check', exact: true }).getByRole('img', { name: 'check', exact: true }))
      .toBeVisible();
  });
}

test('status icon rules preserve class names that contain another namespace', async ({ page }) => {
  await page.goto('/?fixture=status-icon-prefix&profile=overlapping');
  const circle = page.locator('#progress-circle .anticon-progress [class~="glyph.ant-progress-check"]');
  const result = page.locator('#result-success .anticon-result [class~="glyph.ant-progress-check-circle"]');
  const close = page.locator('#alert-error .anticon-alert [class~="glyph.ant-progress-close"]');

  await expect(circle).toHaveCSS('font-size', '36px');
  await expect(result).toHaveCSS('font-size', '54px');
  await expect(close).toHaveCSS('pointer-events', 'none');
});
