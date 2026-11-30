import type { ElementHandle, Locator } from '@playwright/test';
import reference from '../fixtures/ant-design-color-picker-preset-content-reference.json'
  with { type: 'json' };
import { setStylePhase } from '../style/css-object-probe';
import { expect, test } from '../test';

test.use({ viewport: reference.reference.viewport, locale: 'en-US' });

/** Reads preset title text, expansion and the identity of the focused header. */
function readFrame(palette: Locator, original: ElementHandle[]) {
  return palette.evaluate((node, original) => {
    const labels = Array.from(node.querySelectorAll('.ant-color-picker-presets-label'));
    const headers = labels.map(label => label.closest('[aria-expanded]'));
    const emblem = node.querySelector('[data-preset-emblem]');

    return {
      labels: labels.map(label => label.textContent),
      expanded: headers.map(header => header?.getAttribute('aria-expanded')),
      focused: document.activeElement === headers[0],
      same: [headers[0], emblem].map((element, index) => element === original[index])
    };
  }, original);
}

for (const { direction, frames, events } of reference.cases) {
  test('ColorPicker keeps preset headings, expanded state and selection in ' + direction,
    async ({ page }) => {
      await page.goto('/select-components-hydration.html?direction=' + direction);
      await page.addScriptTag({ type: 'module', url: '/color-picker-preset-content.client.ts' });
      const palette = page.getByRole('dialog', { name: 'Color picker', exact: true });
      const brand = palette.getByRole('button', { name: frames[0].labels[0], exact: true });
      const emblem = palette.locator('[data-preset-emblem]');
      const original = await Promise.all([brand.elementHandle(), emblem.elementHandle()]);
      await brand.focus();

      await expect.poll(() => readFrame(palette, original)).toEqual(frames[0]);
      await page.keyboard.press('Enter');
      await setStylePhase(page, 1);
      await expect.poll(() => readFrame(palette, original)).toEqual(frames[1]);

      await palette.getByRole('button', { name: frames[1].labels[1], exact: true }).click();
      const color = palette.getByRole('button', { name: 'rgb(0,0,0)', exact: true });
      await color.click();

      await expect(color).toHaveAttribute('aria-pressed', 'true');
      await expect(page.locator('#probe-events')).toHaveText(events);
    }
  );
}
