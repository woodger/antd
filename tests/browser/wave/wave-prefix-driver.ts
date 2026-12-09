// Measures the same Wave surface in the pinned React build and the public Svelte package.
import type { Locator, Page } from '@playwright/test';

/** Reads the positioned effect without sampling its interpolated opacity or shadow. */
export function readWaveAppearance(wave: Locator) {
  return wave.evaluate(element => {
    const style = getComputedStyle(element);

    return {
      prefix: element.classList[0],
      quick: element.classList.contains('wave-quick'),
      position: style.position,
      pointerEvents: style.pointerEvents,
      duration: style.transitionDuration,
      selectedColor: (element as HTMLElement).style.getPropertyValue('--ant-wave-color'),
      color: style.color
    };
  });
}

/** Drives a provider rename while the previous effect is still running, then checks the next trigger. */
export async function observeWavePrefix(page: Page) {
  const button = page.locator('#wave-prefix-button');
  const original = button.locator('.suite-wave.wave-motion-appear-active');

  await button.click();
  const before = await readWaveAppearance(original);

  await page.locator('#wave-prefix-rename').evaluate((element: HTMLButtonElement) => element.click());
  await button.locator('..').locator('.fresh-wave-ready').waitFor({ state: 'attached' });
  const retained = await readWaveAppearance(original);
  const focused = await button.evaluate(element => document.activeElement === element);

  await button.click();
  const next = await readWaveAppearance(button.locator('.fresh-wave.wave-motion-appear-active'));

  const checkbox = page.locator('#wave-prefix-checkbox');
  await checkbox.check();
  const quickWave = page.locator('.fresh-wave.wave-motion-appear-active.wave-quick');
  // The quick effect starts while the checkbox border itself is transitioning.
  const { color: _color, selectedColor: _selectedColor, ...quick } = await readWaveAppearance(quickWave);

  return { before, retained, focused, next, quick };
}
