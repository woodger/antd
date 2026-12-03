import source from '../../reference/ant-design-slider-orientation.json' with { type: 'json' };
import { readSliderOrientation } from '../fixtures/slider-orientation-cases';
import { expect, test } from '../test';

test('Slider resolves vertical in both modes without replacing range handles', async ({ page }) => {
  await page.goto('/select-components-hydration.html');
  await page.addScriptTag({ type: 'module', url: '/slider-orientation.client.ts' });
  const change = page.getByRole('button', { name: 'Change Slider orientation', exact: true });
  const fixture = page.locator('[data-orientation-phase]');
  const end = page.getByRole('slider', { name: 'Range end', exact: true });
  const original = await end.elementHandle();
  await end.focus();

  for (const [phase, expected] of source.frames.entries()) {
    if (phase > 0) {
      await change.dispatchEvent('click');
    }

    await expect(fixture).toHaveAttribute('data-orientation-phase', String(phase));
    expect(await page.evaluate(readSliderOrientation)).toEqual(expected);
    await expect(end).toBeFocused();

    const key = source.keyValues.find(key => key.phase === phase);
    if (key) {
      await end.press('ArrowRight');

      await expect(end).toHaveAttribute('aria-valuenow', key.value);
    }
  }

  const retained = await end.evaluate((node, previous) => ({
    node: node === previous, focus: document.activeElement === node
  }), original);

  expect(retained).toEqual(source.retained);
  expect(await page.locator('input[vertical]').count()).toBe(0);
  await original?.dispose();
});
