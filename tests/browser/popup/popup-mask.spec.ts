import { expect, test } from '../test';
import reference from '../fixtures/ant-design-popup-mask-reference.json' with { type: 'json' };
import registry from '../../porting-registry';
import { observePopupMask, popupMaskCss, popupMaskProfiles } from './popup-mask-driver';

test.use({
  viewport: reference.reference.viewport,
  locale: reference.reference.locale,
  timezoneId: reference.reference.timeZone,
  reducedMotion: 'no-preference'
});

for (const profile of popupMaskProfiles) {
  test(`${profile} matches the delegated Ant Design popup mask`, async ({ page }) => {
    expect(reference.reference).toMatchObject({
      version: registry.upstream.version,
      revision: registry.upstream.revision,
      repeat: 2
    });
    await page.goto(`/select-components-hydration.html?profile=${profile}`);
    await page.addStyleTag({ content: popupMaskCss });
    await page.addScriptTag({ type: 'module', url: '/popup-mask.client.ts' });

    expect(await observePopupMask(page, profile)).toEqual(reference.cases[profile]);
  });
}

test('keeps the active mask with its panel through retargeting and removes it on unmount',
  async ({ page }) => {
    await page.goto('/select-components-hydration.html?profile=dropdown');
    await page.addScriptTag({ type: 'module', url: '/popup-mask.client.ts' });
    await page.locator('#probe-mask-open').dispatchEvent('click');
    const inside = page.getByRole('button', { name: 'Inside mask probe' });
    await inside.click();

    const main = page.locator('#probe-mask-portal');
    const before = await main.locator('.ant-dropdown-mask').elementHandle();
    await page.locator('#probe-mask-lock').click();
    await expect(page.locator('.probe-mask-popup')).toBeVisible();
    await expect(page.locator('#probe-mask-events')).toHaveText('[["inside"]]');

    await page.locator('#probe-mask-move').dispatchEvent('click');
    const alternate = page.locator('#probe-mask-alternate');
    const after = alternate.locator('.ant-dropdown-mask + .probe-mask-popup');
    await expect(after).toBeVisible();
    expect(await after.evaluate((popup, mask) => popup.previousElementSibling === mask, before))
      .toBe(true);
    await expect(main.locator('.ant-dropdown-mask')).toHaveCount(0);

    await page.locator('#probe-mask-remove').dispatchEvent('click');
    await expect(page.locator('.ant-dropdown-mask, .probe-mask-popup')).toHaveCount(0);
  });
