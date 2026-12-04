import { expect, test } from '../test';

const components = ['tooltip', 'popover', 'popconfirm'];

for (const kind of components) {
  for (const binding of [false, true]) {
    const mode = binding ? 'a function binding' : 'an open prop';
    test(`${kind} honors the visibility owner with ${mode}`, async ({ page }) => {
      await page.goto(`/?fixture=overlay-controlled-open&kind=${kind}&binding=${binding}`);
      const trigger = page.locator('#controlled-overlay-trigger');
      const panel = page.locator('.controlled-overlay-panel');
      const events = page.locator('#controlled-overlay-events');
      const opening = binding ? [['binding', true], ['request', true]] : [['request', true]];
      const closing = binding ? [['binding', false], ['request', false]] : [['request', false]];

      await trigger.click();

      await expect(events).toHaveText(JSON.stringify(opening));
      await expect(panel).toBeHidden();

      await page.locator('#controlled-overlay-open').dispatchEvent('click');
      await expect(panel).toBeVisible();
      await trigger.click();

      const afterTrigger = [...opening, ...closing];
      await expect(events).toHaveText(JSON.stringify(afterTrigger));
      await expect(panel).toBeVisible();

      await page.locator('#controlled-overlay-outside').click();

      const afterOutside = [...afterTrigger, ...closing];
      await expect(events).toHaveText(JSON.stringify(afterOutside));
      await expect(panel).toBeVisible();

      await page.locator('#controlled-overlay-close').dispatchEvent('click');

      await expect(panel).toBeHidden();
      await expect(events).toHaveText(JSON.stringify(afterOutside));
    });
  }
}
