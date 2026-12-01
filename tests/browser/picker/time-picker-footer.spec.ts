import observation from '../../reference/ant-design-time-picker-footer-observation.json'
  with { type: 'json' };
import { expect, test } from '../test';

const fixedTime = new Date(observation.reference.time);
test.use({ viewport: observation.reference.viewport, locale: 'en-US', timezoneId: 'UTC' });

for (const { kind, modes } of observation.react) {
  test(`${kind} passes the panel mode to its time footer`, async ({ page }) => {
    await page.clock.setFixedTime(fixedTime);
    await page.goto('/picker-selector.html?scenario=time-footer&kind=' + kind);
    const root = page.locator('.ant-picker');
    const inputs = root.locator('input');
    const footer = page.locator('output[data-footer-mode]:visible');
    await expect(root).toBeVisible();
    await expect(footer).toHaveCount(0);

    const selector = kind === 'multiple' ? root : inputs.first();
    await selector.click();

    await expect(footer).toHaveAttribute('data-footer-mode', modes[0]);
    if (kind === 'range') {
      await inputs.nth(1).click();

      await expect(footer).toHaveAttribute('data-footer-mode', modes[1]);
    }
  });
}
