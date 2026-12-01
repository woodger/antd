import observation from '../../reference/ant-design-tree-select-selection-owner-observation.json'
  with { type: 'json' };
import { expect, test } from '../test';

test.use({ viewport: { width: 980, height: 640 }, reducedMotion: 'reduce' });

for (const { profile, events, expanded } of observation.react) {
  test(`TreeSelect completes the selection for ${profile}`, async ({ page }) => {
    const query = new URLSearchParams({ profile });
    await page.goto('/tree-select-selection-owner.html?' + query);
    const editor = page.locator('#tree-owner-editor');
    const popup = page.locator('.ant-select-dropdown:popover-open');
    const option = popup.getByText('Alpha', { exact: true });
    const expected = [...events];
    if (profile === 'keyboard-unmount') {
      // Svelte releases a deferred keyboard close when the field has been removed.
      expect(expected.pop()).toEqual(['open', false]);
    }
    await editor.click();

    if (profile === 'keyboard-unmount') {
      await option.waitFor();
      await editor.press('ArrowDown');
      await editor.press('Enter');
    }
    else {
      await option.click();
    }

    if (expanded === null) {
      await expect(editor).toHaveCount(0);
      await expect(page.locator('.ant-select-dropdown')).toHaveCount(0);
    }
    else {
      await expect(editor).toHaveAttribute('aria-expanded', expanded);
    }
    await page.evaluate(() => new Promise(resolve =>
      requestAnimationFrame(() => requestAnimationFrame(resolve))));
    await expect(page.locator('#tree-owner-events')).toHaveText(JSON.stringify(expected));
  });
}
