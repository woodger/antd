import type { Locator, Page } from '@playwright/test';
import reference from '../fixtures/ant-design-slider-handle-hover-reference.json'
  with { type: 'json' };
import { expect, test } from '../test';

interface Point { x: number; y: number; }

test.use({ viewport: reference.reference.viewport, locale: 'en-US' });

/** Mounts the fixture and resolves the element that supplies the pseudo-element bounds. */
async function mountProbe(page: Page, id: string) {
  await page.goto('/select-components-hydration.html?profile=' + id);
  await page.addScriptTag({ type: 'module', url: '/slider-handle-hover.client.ts' });
  return page.locator('.probe-slider [data-ant-slider-part="handle"]');
}

/** Reads both pseudo-element boxes and the tooltip anchored to the real native control. */
function readFrame(handle: Locator, point: Point | null) {
  return handle.evaluate((node, point) => {
    const before = getComputedStyle(node, '::before');
    const after = getComputedStyle(node, '::after');
    const popup = document.querySelector('.ant-tooltip:popover-open');
    const rect = popup?.getBoundingClientRect();
    const control = node.parentElement?.querySelector('input[type="range"]');

    return {
      hit: [before.width, before.height],
      visible: [after.width, after.height, after.outlineWidth],
      shadow: after.boxShadow,
      text: popup?.textContent?.trim() ?? null,
      value: control?.getAttribute('aria-valuenow') ?? null,
      point: point && rect ? [rect.x + rect.width / 2 - point.x, rect.bottom - point.y] : null,
      events: JSON.parse(document.getElementById('probe-events')?.textContent ?? 'null')
    };
  }, point);
}

for (const [index, { id, frames }] of reference.cases.entries()) {
  test('Slider matches the handle hover boundary for ' + id, async ({ page }) => {
    const profile = reference.settings.profiles[index];
    const handle = await mountProbe(page, id);
    const bounds = await handle.boundingBox();
    if (!bounds) {
      throw new Error('Missing measured Slider handle');
    }

    const center = { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 };
    const axis = profile.orientation === 'vertical' ? 'y' : 'x';
    /** Places the pointer along the track without relying on the absolute handle position. */
    const offset = (delta: number) => ({ ...center, [axis]: center[axis] + delta });
    const away = { x: 20, y: 20 };
    const positions = [away, offset(85), offset(profile.edge), offset(profile.enter),
      offset(profile.edge), offset(85), away];

    for (const [phase, { point, ...expected }] of frames.entries()) {
      const label = reference.settings.phases[phase];
      await test.step(label, async () => {
        const { x, y } = positions[phase];
        await page.mouse.move(x, y);
        // Observe a settled state even when a tooltip must stay closed across its enter delay.
        await page.waitForTimeout(reference.settings.wait);

        const origin = profile.requests && phase >= 3 ? positions[3] : null;
        const { point: actualPoint, ...actual } = await readFrame(handle, origin);
        // Disabled native inputs intentionally keep their tooltip closed.
        expect(actual).toEqual(profile.disabled ? { ...expected, text: null } : expected);
        if (actualPoint && point) {
          expect(Math.abs(actualPoint[0] - point[0])).toBeLessThanOrEqual(1);
          expect(Math.abs(actualPoint[1] - point[1])).toBeLessThanOrEqual(1);
        }
        else {
          expect(actualPoint).toEqual(point);
        }
      });
    }
  });
}

test('Slider recalculates hover when the handle moves under a stationary pointer', async ({
  page
}) => {
  const handle = await mountProbe(page, 'horizontal');
  const bounds = await handle.boundingBox();
  if (!bounds) {
    throw new Error('Missing measured Slider handle');
  }
  await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);

  for (const [index, value] of reference.settings.stationarity.entries()) {
    await page.locator(`button[data-value="${value}"]`).dispatchEvent('click');
    await page.waitForTimeout(reference.settings.wait);

    expect(await readFrame(handle, null), 'After the owner sets ' + value)
      .toEqual(reference.stationary[index]);
  }
});
