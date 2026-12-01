import type { ElementHandle, Locator } from '@playwright/test';
import reference from '../fixtures/ant-design-slider-mark-content-reference.json'
  with { type: 'json' };
import { setStylePhase } from '../style/css-object-probe';
import { expect, test } from '../test';

test.use({ viewport: reference.reference.viewport, locale: 'en-US' });

/** Reads the actual marks and values while retaining their original DOM identity. */
function readState(first: Locator, original: ElementHandle[]) {
  return first.evaluate((handle, { original, labels }) => {
    const marks = [...document.querySelectorAll<HTMLButtonElement>('.ant-slider-mark-text')]
      .map((mark, index) => ({
        label: mark.textContent,
        emphasis: mark.querySelector('em')?.textContent ?? null,
        active: mark.classList.contains('ant-slider-mark-text-active'),
        own: Object.fromEntries(['color', 'outline-offset', '--probe-mark'].map(name =>
          [name, mark.style.getPropertyValue(name)]
        )),
        same: mark === original[index]
      }));
    const values = labels.flatMap(label => {
      const target = document.querySelector(`[aria-label="${label}"]`);
      return target ? [target.getAttribute('aria-valuenow')] : [];
    });

    return {
      marks,
      values,
      dots: document.querySelectorAll('.ant-slider-dot').length,
      focused: handle === document.activeElement,
      events: JSON.parse(document.getElementById('probe-events')?.textContent ?? 'null')
    };
  }, { original, labels: reference.settings.labels });
}

for (const { profile, frames, afterClick, afterKey } of reference.cases) {
  test('Slider keeps structured marks interactive for ' + profile, async ({ page }) => {
    await page.goto('/select-components-hydration.html?profile=' + profile);
    await page.addScriptTag({ type: 'module', url: '/slider-mark-content.client.ts' });
    const first = page.getByRole('slider', { name: reference.settings.labels[0], exact: true });
    await first.focus();
    const original = await page.locator('.ant-slider-mark-text').elementHandles();

    for (const [phase, frame] of frames.entries()) {
      await setStylePhase(page, phase);
      await expect.poll(() => readState(first, original), { message: 'Mark phase ' + phase })
        .toEqual(frame);
    }
    await expect(page.getByRole('button', { name: '60', exact: true })).toHaveText('');
    await expect(page.getByRole('button', { name: '80', exact: true })).toHaveText('');

    await page.locator('[data-probe-choice]').click();

    // The native buttons preserve the handle's focus on pointer selection.
    await expect.poll(() => readState(first, original)).toEqual({ ...afterClick, focused: true });

    await first.press('ArrowRight');

    await expect.poll(() => readState(first, original)).toEqual(afterKey);
  });
}
