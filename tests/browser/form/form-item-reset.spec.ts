import { test, expect } from '../test';
import reference from '../fixtures/ant-design-form-item-reset-reference.json' with { type: 'json' };

test.use({ viewport: reference.reference.viewport, reducedMotion: 'reduce' });

test('FormItem reset callbacks observe the source order and the previous DOM', async ({ page }) => {
  await page.goto('/?fixture=form-item-reset');
  const trace = page.getByLabel('Field reset trace', { exact: true });

  for (const frame of reference.frames) {
    await page.getByRole('button', { name: frame.id, exact: true }).click();

    await expect.poll(async () => {
      const report = await trace.textContent();
      return report ? JSON.parse(report) : undefined;
    }, { message: `Reset trace for ${frame.id}` }).toEqual(frame);
  }
});

test('FormItem reset callbacks follow nested field mounts and remounts', async ({ page }) => {
  await page.goto('/?fixture=form-item-reset');
  const button = page.getByRole('button', { name: 'Reset nested items', exact: true });
  const order = page.getByLabel('Nested reset order', { exact: true });

  for (const expected of reference.nestedOrder) {
    await button.click();

    await expect(order).toHaveText(JSON.stringify(expected));
  }
});
