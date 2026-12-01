import observation from '../../reference/ant-design-mentions-selection-owner-observation.json'
  with { type: 'json' };
import { expect, test } from '../test';

test.use({ viewport: { width: 980, height: 640 }, reducedMotion: 'reduce' });

for (const { profile, events, field } of observation.react) {
  test(`completes the Mentions selection during owner updates for ${profile}`, async ({ page }) => {
    const query = new URLSearchParams({ 'mentions-selection-owner': profile });
    await page.goto('/select-components-hydration.html?' + query);
    await page.addScriptTag({ type: 'module', url: '/mentions-selection-owner.client.ts' });
    const editor = page.locator('#mentions-owner');
    await editor.pressSequentially('@al');
    const option = page.getByRole('option', { name: 'Alice', exact: true });
    await expect(option).toBeVisible();

    if (profile.endsWith('-key')) {
      await editor.press('Enter');
    }
    else {
      await option.click();
    }

    await expect(page.getByRole('listbox')).toHaveCount(0);
    if (field === null) {
      await expect(editor).toHaveCount(0);
    }
    else {
      await expect.poll(() => editor.evaluate((element: HTMLTextAreaElement) => ({
        text: element.value,
        focused: document.activeElement === element,
        selection: [element.selectionStart, element.selectionEnd]
      }))).toEqual(field);
    }
    await expect(page.locator('#mentions-owner-events')).toHaveText(JSON.stringify(events));
  });
}
