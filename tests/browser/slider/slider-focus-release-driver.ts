import type { Page } from '@playwright/test';

export const sliderFocusReleaseCases = [
  { id: 'single-release', mode: 'single', action: 'release' },
  { id: 'range-release', mode: 'range', action: 'release' },
  { id: 'single-hover', mode: 'single', action: 'hover' },
  { id: 'range-hover', mode: 'range', action: 'hover' },
  { id: 'range-refocus', mode: 'range', action: 'refocus' },
  { id: 'pinned-range', mode: 'pinned', action: 'release' },
  { id: 'single-drag', mode: 'single', action: 'drag' },
  { id: 'range-drag', mode: 'range', action: 'drag' }
] as const;

export type SliderFocusReleaseCase = (typeof sliderFocusReleaseCases)[number];

/** Compares tooltip visibility and actual focus across the mouseup animation frames. */
export async function observeSliderFocusRelease(page: Page, sample: SliderFocusReleaseCase) {
  const inputs = page.getByRole('slider');
  const first = inputs.first();
  await first.waitFor();
  await page.clock.install({ time: new Date('2026-01-01T00:00:00Z') });
  await page.clock.pauseAt(new Date('2026-01-01T00:00:01Z'));
  await first.focus();
  await page.clock.runFor(160);
  const steps = [{ step: 'focused', ...await readState(page) }];

  if (sample.action === 'drag' || sample.action === 'hover') {
    const thumb = page.locator('#slider-release-stage .ant-slider-handle').first();
    const bounds = await thumb.boundingBox();
    if (!bounds) throw new Error('Missing slider handle');
    const x = bounds.x + bounds.width / 2;
    const y = bounds.y + bounds.height / 2;
    await page.mouse.move(x, y);

    if (sample.action === 'drag') {
      await page.mouse.down();
      await page.mouse.move(x + 28, y + 84);
      await page.clock.runFor(160);
      steps.push({ step: 'dragging', ...await readState(page) });
      await page.mouse.up();
    }
    else {
      await page.clock.runFor(160);
      await first.dispatchEvent('mouseup');
    }
  }
  else {
    await page.locator('#release-target').click();
  }

  steps.push({ step: 'released', ...await readState(page) });
  await page.clock.runFor(16);
  steps.push({ step: 'first-frame', ...await readState(page) });

  if (sample.action === 'refocus') {
    await inputs.last().focus();
  }

  await page.clock.runFor(160);
  steps.push({ step: 'settled', ...await readState(page) });

  if (sample.action === 'hover') {
    await page.mouse.move(8, 8);
    await page.clock.runFor(160);
    steps.push({ step: 'left-handle', ...await readState(page) });
  }
  return steps;
}

/** Reads each visible tooltip and the focused handle without depending on its element type. */
function readState(page: Page) {
  return page.evaluate(() => {
    const handles = Array.from(document.querySelectorAll(
      '#slider-release-stage [role="slider"], #slider-release-stage input[type="range"]'
    ));
    const panels = Array.from(document.querySelectorAll('.ant-slider-tooltip')).filter(
      element => element.getClientRects().length > 0
        && getComputedStyle(element).visibility === 'visible'
    );
    return {
      focused: handles.findIndex(element => element === document.activeElement),
      panels: panels.map(element => element.textContent?.trim() ?? '').sort()
    };
  });
}
