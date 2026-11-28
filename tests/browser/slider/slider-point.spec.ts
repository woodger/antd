import type { Page } from '@playwright/test';
import { expect, test } from '../test';
import reference from '../fixtures/ant-design-slider-point-reference.json' with { type: 'json' };

type Sample = typeof reference.observations[number];
type Entries = Record<number, readonly [x: number, y: number]>;

/** Drives the same coordinates relative to the visible thumb as the React capture. */
async function applyAction(page: Page, step: string, entries: Entries) {
  const [action, handle] = step.split('-');
  const index = Number(handle ?? 0);
  const scope = page.locator('.slider-point-stage');
  const control = scope.getByRole('slider').nth(index);

  if (['enter', 'center', 'within', 'drag', 'tap'].includes(action)) {
    const bounds = await scope.locator(`.ant-slider-handle-${index + 1}`).boundingBox();
    if (!bounds) {
      throw new Error(`Slider point reference thumb ${index} is missing`);
    }
    const x = bounds.x + bounds.width / 2;
    const y = bounds.y + bounds.height / 2;
    if (action === 'enter' || action === 'tap') entries[index] = [x + 3, y + 2];
    if (action === 'center') entries[index] = [x, y];

    if (action === 'tap') await page.touchscreen.tap(x + 3, y + 2);
    else if (action === 'enter') await page.mouse.move(x + 3, y + 2);
    else if (action === 'within') await page.mouse.move(x - 2, y);
    else if (action === 'drag') await page.mouse.move(x + 144, y + 72);
    else await page.mouse.move(x, y);
  }
  else if (action === 'away') await page.mouse.move(20, 500);
  else if (action === 'focus') await control.focus();
  else if (action === 'blur') await control.blur();
  else if (action === 'key') await control.press('ArrowRight');
  else if (action === 'down') await page.mouse.down();
  else if (action === 'up') await page.mouse.up();
  else if (action === 'enable' || action === 'disable') {
    await page.getByRole('button', { name: 'Toggle Slider point' }).dispatchEvent('click');
  }
  else if (action === 'lock' || action === 'unlock') {
    await page.getByRole('button', { name: 'Toggle pinned tooltips' }).dispatchEvent('click');
  }
  else if (action === 'resize') {
    const viewport = page.viewportSize();
    if (!viewport) throw new Error('Slider point scenarios require a fixed viewport');
    await page.setViewportSize({ ...viewport, width: viewport.width + 1 });
  }
  else if (action !== 'initial') {
    throw new Error(`Unknown Slider point action ${action}`);
  }
}

/** Measures both candidates for the anchor with real layout and the native control's focus. */
function snapshot(page: Page, entries: Entries) {
  return page.evaluate(points => {
    const scope = document.querySelector('.slider-point-stage');
    const eventLog = document.querySelector('[data-testid="slider-point-events"]');
    if (!scope || !eventLog) {
      throw new Error('Slider point fixture is missing');
    }

    const controls = [...scope.querySelectorAll('input[type="range"]')];
    const values = controls.map(node => Number(node.getAttribute('aria-valuenow')));
    const focusIndex = controls.findIndex(node => node === document.activeElement);
    const surfaces = [...document.querySelectorAll<HTMLElement>('[role="tooltip"]:popover-open')];
    const tooltips = surfaces.map(node => {
      const value = Number(node.textContent);
      const index = values.indexOf(value);
      const thumb = scope.querySelector(`.ant-slider-handle-${index + 1}`);
      const anchor = thumb?.getBoundingClientRect();
      const popup = node.getBoundingClientRect();
      const x = popup.x + popup.width / 2;
      const y = popup.bottom;
      const point = points[index];
      const semanticEnabled = node.classList.contains('slider-point-enabled');
      const semanticDisabled = node.classList.contains('slider-point-disabled');

      return {
        value, placement: node.dataset.antPlacement ?? null,
        semanticPoint: semanticEnabled || semanticDisabled ? semanticEnabled : undefined,
        position: anchor ? [x - anchor.x - anchor.width / 2, y - anchor.top] : [],
        pointOffset: point ? [x - point[0], y - point[1]] : null
      };
    }).sort((a, b) => a.value - b.value);
    const events: unknown = JSON.parse(eventLog.textContent ?? '[]');

    return { values, focusIndex, tooltips, events };
  }, entries);
}

/** Maps the measured frames to the native Slider event and alignment contracts. */
function expectedFrame(sample: Sample, index: number, step: string) {
  const frame = sample.frames[index];
  if (sample.id === 'single-reactive' && (step === 'enable' || step === 'disable')) {
    // Ant Design applies the changed option on the next resize. The native popup reacts now.
    return sample.frames[index + 1];
  }
  if (step === 'up' && frame.focusIndex >= 0 && !frame.tooltips.length) {
    // The native tooltip stays open while the range input retains focus.
    return { ...frame, tooltips: sample.frames[index - 1].tooltips };
  }
  if (sample.id === 'single-touch' && step === 'tap-0') {
    // A touch that leaves the native scalar input unchanged neither focuses nor completes it.
    return { ...frame, focusIndex: -1, events: [] };
  }
  return frame;
}

/** Accommodates pixel rounding of the source box without allowing a different anchor. */
function checkOffset(actual: number[] | null, source: number[] | null) {
  if (actual && source) {
    expect(actual).toHaveLength(2);
    expect(Math.abs(actual[0] - source[0])).toBeLessThanOrEqual(1.25);
    expect(Math.abs(actual[1] - source[1])).toBeLessThanOrEqual(0.5);
  }
  else {
    expect(actual).toEqual(source);
  }
}

for (const sample of reference.observations) {
  test.describe(`Slider ${sample.id}`, () => {
    test.use({ viewport: { width: 900, height: 620 }, hasTouch: Boolean(sample.touch) });

    test('aligns the tooltip and keeps the native control state', async ({ page }) => {
      await page.goto('/?fixture=slider-point');
      await page.getByLabel('Slider point scenario').selectOption(sample.id);
      const entries: Entries = {};

      for (const [index, step] of sample.steps.entries()) {
        await test.step(step, async () => {
          await applyAction(page, step, entries);
          const frame = expectedFrame(sample, index, step);
          const { tooltips: referenceTips, ...sourceState } = frame;

          await expect(async () => {
            const { tooltips, ...controlState } = await snapshot(page, entries);

            expect(controlState).toEqual(sourceState);
            expect(tooltips).toHaveLength(referenceTips.length);
            for (const [tipIndex, tip] of tooltips.entries()) {
              const source = referenceTips[tipIndex];
              const semanticPoint = 'semanticPoint' in source ? source.semanticPoint : undefined;
              expect([tip.value, tip.placement, tip.semanticPoint])
                .toEqual([source.value, source.placement, semanticPoint]);
              checkOffset(tip.position, source.position);
              checkOffset(tip.pointOffset, source.pointOffset);
            }
          }).toPass({ timeout: 4000 });
        });
      }
    });
  });
}

test('updates alignment on the same open popup while preserving focus and description', async ({
  page
}) => {
  await page.setViewportSize({ width: 900, height: 620 });
  await page.goto('/?fixture=slider-point');
  await page.getByLabel('Slider point scenario').selectOption('single-reactive');
  const entries: Entries = {};
  await applyAction(page, 'enter-0', entries);
  const control = page.getByRole('slider', { name: 'Scalar point' });
  await control.focus();
  const popup = page.locator('[role="tooltip"]:popover-open');
  const original = await popup.elementHandle();
  const description = await control.getAttribute('aria-describedby');
  await expect(popup).toHaveClass(/\bslider-point-disabled\b/);

  await applyAction(page, 'enable', entries);

  await expect(popup).toHaveClass(/\bslider-point-enabled\b/);
  await expect(async () => {
    const { tooltips } = await snapshot(page, entries);
    checkOffset(tooltips[0]?.pointOffset ?? null, [-1, -4]);
  }).toPass({ timeout: 4000 });
  expect(await popup.evaluate((element, before) => element === before, original)).toBe(true);
  expect(description).toBeTruthy();
  await expect(control).toBeFocused();
  await expect(control).toHaveAttribute('aria-describedby', description ?? '');
  await expect(control).toHaveAccessibleDescription('25');
});
