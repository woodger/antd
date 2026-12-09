import { test, expect } from '../test';
import { observeWavePrefix, readWaveAppearance } from './wave-prefix-driver';
import reference from '../../reference/ant-design-wave-prefix-reference.json' with { type: 'json' };

test.beforeEach(async ({ page }) => {
  await page.goto('/?fixture=wave-prefix');
  await expect(page.locator('#wave-prefix-fixture')).toBeVisible();
});

test('default and quick Wave adopt the new prefix while the old transition finishes', async ({ page }) => {
  const previousStyle = page.locator('style[data-ant-wave-style="suite-wave"]');
  await expect(previousStyle).toHaveCount(1);
  expect(await previousStyle.evaluate((element: HTMLStyleElement) => element.nonce))
    .toBe('wave-prefix-nonce');

  const { before, retained, focused, next, quick } = await observeWavePrefix(page);

  // React writes the target color in --ant-wave-color while the custom rule reads --suite-wave-color.
  expect(before).toEqual({
    ...reference.appearance.before, color: reference.appearance.before.selectedColor
  });
  expect(retained).toEqual(before);
  expect(focused).toBe(reference.appearance.focused);
  expect(next).toEqual({
    ...reference.appearance.next, color: reference.appearance.next.selectedColor
  });
  expect(quick).toEqual(reference.appearance.quick);
  await expect(page.locator('#wave-prefix-checkbox')).toBeChecked();

  const previous = page.locator('#wave-prefix-button .suite-wave');
  await previous.evaluate(element => {
    const ended = new TransitionEvent('transitionend', { propertyName: 'opacity', bubbles: true });
    element.dispatchEvent(ended);
  });

  await expect(previous).toHaveCount(0);
  await expect(previousStyle).toHaveCount(0);
  await expect(page.locator('#wave-prefix-button .fresh-wave')).toHaveCount(1);
});

test('custom Wave receives the nested or latest prefix and can use its color property', async ({ page }) => {
  await page.locator('#wave-prefix-nested').check();
  await page.locator('#wave-prefix-custom').click();

  await expect(page.locator('#wave-prefix-reports')).toHaveText(JSON.stringify(reference.reports));
  await expect(page.locator('style[data-ant-wave-style="nested-wave"]')).toHaveCount(1);
  await expect(page.locator('style[data-ant-wave-style="suite-wave"]')).toHaveCount(0);
});

test('literal prefixes, unmount, and zeroRuntime preserve Wave style ownership', async ({ page }) => {
  const styles = page.locator('style[data-ant-wave-style]');
  await expect(styles).toHaveCount(2);
  const prebuiltStyle = page.locator('style[data-ant-wave-style="prebuilt-wave"]');
  await expect(prebuiltStyle).toHaveCount(0);
  await page.addStyleTag({ content: `
    .prebuilt-wave {
      position: absolute;
      pointer-events: none;
    }
  ` });
  const prebuilt = page.locator('#wave-prefix-prebuilt');
  await prebuilt.click();
  await expect(prebuilt.locator('.prebuilt-wave')).toHaveCSS('pointer-events', 'none');
  await expect(prebuiltStyle).toHaveCount(0);

  await page.getByRole('button', { name: 'Use a literal Wave prefix' }).click();
  const button = page.locator('#wave-prefix-button');
  await button.click();
  const wave = button.locator('[class~="literal:wave-wave"].wave-motion-appear-active');

  expect(await readWaveAppearance(wave)).toMatchObject({
    position: 'absolute', pointerEvents: 'none', duration: '0.4s, 2s', color: 'rgb(18, 85, 170)'
  });
  await page.getByRole('button', { name: 'Unmount Wave owner' }).click();

  await expect(styles).toHaveCount(0);
  await expect(wave).toHaveCount(0);
});
