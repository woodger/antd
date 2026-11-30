import type { Locator } from '@playwright/test';
import reference from '../fixtures/ant-design-slider-formatted-tooltip-reference.json'
  with { type: 'json' };
import { setStylePhase } from '../style/css-object-probe';
import { expect, test } from '../test';

test.use({ viewport: reference.reference.viewport, locale: 'en-US' });

/** Measures the visible panels and the owner's current numeric state and callback history. */
function readState(first: Locator) {
  return first.evaluate((handle, labels) => {
    const panels = [...document.querySelectorAll('.probe-slider-popup:popover-open')].map(
      node => {
        const container = node.querySelector('[data-ant-tooltip-container]');
        if (!container) {
          throw new Error('Missing formatted tooltip content');
        }
        return {
          content: container.textContent.trim(),
          authoredValue: node.querySelector('[data-probe-value]')?.getAttribute('data-probe-value')
            ?? null,
          owner: node.classList.contains('ant-slider-tooltip')
        };
      }
    );
    const values = labels.flatMap(label => {
      const target = document.querySelector(`[aria-label="${label}"]`);
      return target ? [target.getAttribute('aria-valuenow')] : [];
    });

    return {
      focused: handle === document.activeElement,
      panels,
      values,
      events: JSON.parse(document.getElementById('probe-events')?.textContent ?? 'null')
    };
  }, reference.settings.labels);
}

for (const { profile, frames } of reference.cases) {
  test('Slider renders formatted values for ' + profile, async ({ page }) => {
    await page.goto('/select-components-hydration.html?profile=' + profile);
    await page.addScriptTag({ type: 'module', url: '/slider-formatted-tooltip.client.ts' });
    const first = page.getByRole('slider', { name: reference.settings.labels[0], exact: true });
    await first.focus();

    for (const [phase, frame] of frames.entries()) {
      await setStylePhase(page, phase);
      if (phase === 1) await first.press('ArrowRight');
      // Slider retains its native suppression for an empty formatter result.
      const expected = reference.settings.phases[phase] === 'empty-value'
        ? { ...frame, panels: [] } : frame;
      await expect.poll(() => readState(first), { message: 'Formatter phase ' + phase })
        .toEqual(expected);
      const description = await first.getAttribute('aria-describedby');
      if (expected.panels.length) {
        const ids = await page.locator('.probe-slider-popup:popover-open').evaluateAll(
          nodes => nodes.map(node => node.id)
        );
        expect(ids).toContain(description);
      }
      else {
        expect(description).toBeNull();
      }
    }
  });
}
