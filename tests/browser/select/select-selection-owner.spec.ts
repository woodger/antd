import observation from '../../reference/ant-design-select-selection-owner-observation.json'
  with { type: 'json' };
import { expect, test } from '../test';

test.use({ viewport: { width: 980, height: 640 }, reducedMotion: 'reduce' });

for (const { profile, events } of observation.react) {
  test(`keeps Select callback props during a synchronous owner update for ${profile}`, async ({
    page
  }) => {
    const query = new URLSearchParams({ profile });
    await page.goto('/select-selection-owner.html?' + query);
    const editor = page.locator('#owner-editor');

    if (profile === 'tag-remove') {
      await page.locator('.ant-select-selection-item-remove').first().click();
    }
    else if (profile === 'token-split') {
      await editor.fill('Alpha;Beta');
    }
    else if (profile === 'tag-submit') {
      await editor.fill('free');
      await editor.press('Enter');
    }
    else {
      await editor.click();
      await page.getByRole('option', { name: 'Alpha', exact: true }).click();
    }

    await expect(page.locator('#owner-events')).toHaveText(JSON.stringify(events));
    if (profile === 'unmount') {
      await expect(editor).toHaveCount(0);
      await expect(page.locator('.ant-select-dropdown')).toHaveCount(0);
    }
  });
}
