import observation from '../../reference/ant-design-cascader-selection-owner-observation.json'
  with { type: 'json' };
import { expect, test } from '../test';

test.use({ viewport: { width: 980, height: 640 }, reducedMotion: 'reduce' });

for (const { profile, events, expanded } of observation.react) {
  test(`completes the Cascader selection during owner updates for ${profile}`, async ({ page }) => {
    const query = new URLSearchParams({ scenario: 'selection-owner', profile });
    await page.goto('/cascader-control-events.html?' + query);
    const field = page.locator('#cascader-owner');
    const option = page.locator('.ant-cascader-menu-item-content').getByText('Alpha', { exact: true });
    await field.click();

    if (profile === 'unmount-key') {
      await option.waitFor();
      await field.press('ArrowDown');
      await field.press('Enter');
    }
    else {
      await option.click();
    }

    if (expanded === null) {
      await expect(field).toHaveCount(0);
      await expect(page.locator('.ant-cascader-dropdown')).toHaveCount(0);
    }
    else {
      await expect(field).toHaveAttribute('aria-expanded', expanded);
    }
    await page.evaluate(() => new Promise(resolve =>
      requestAnimationFrame(() => requestAnimationFrame(resolve))));
    await expect(page.locator('#cascader-owner-events')).toHaveText(JSON.stringify(events));
  });
}
