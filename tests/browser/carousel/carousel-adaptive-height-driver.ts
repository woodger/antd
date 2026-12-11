// Measures the visible viewport while slide content changes independently of the selected index.
import type { Page } from '@playwright/test';

export const carouselHeightModes = ['horizontal', 'vertical', 'fade', 'loop', 'fixed'] as const;
export const carouselHeightMotionModes = ['motion-equal', 'motion-different', 'motion-edit'] as const;
export const carouselHeightProfiles = [...carouselHeightModes, ...carouselHeightMotionModes];
export type CarouselHeightProfile = typeof carouselHeightProfiles[number];

export const carouselHeightEdits = {
  'grow-first': { index: 0, height: 174 },
  'shrink-first': { index: 0, height: 56 },
  'grow-inactive': { index: 1, height: 196 },
  'grow-second': { index: 1, height: 228 },
  'grow-former': { index: 0, height: 142 }
};

/** Gives the animation control two slides of the same height until the owner edits one. */
export function initialCarouselHeights(mode: CarouselHeightProfile) {
  return [80, mode === 'motion-equal' || mode === 'motion-edit' ? 80 : 116, 92];
}

/** Leaves time to edit the second slide before an animated transition completes. */
export function carouselHeightSpeed(mode: CarouselHeightProfile) {
  return carouselHeightMotionModes.some(candidate => candidate === mode) ? 300 : 0;
}

/** Samples the current slide, clipped viewport, and authored editor after layout settles. */
function readFrame(page: Page) {
  return page.evaluate(async () => {
    for (let frame = 0; frame < 9; frame++) await new Promise(requestAnimationFrame);

    const root = document.getElementById('adaptive-carousel');
    const viewport = root?.querySelector<HTMLElement>('.slick-list');
    const slide = root?.querySelector<HTMLElement>('.slick-current');
    const editor = root?.querySelector<HTMLInputElement>('[data-index="0"] input');
    if (!viewport || !slide || !editor) throw new Error('Missing Carousel height fixture');

    return {
      index: Number(slide.dataset.index),
      height: viewport.clientHeight,
      inlineHeight: viewport.style.height,
      slideHeight: slide.offsetHeight,
      draft: editor.value,
      draftFocused: editor === document.activeElement
    };
  });
}

/** Changes active and inactive content without shifting focus through the owner controls. */
export async function observeCarouselHeight(page: Page) {
  const root = page.locator('#adaptive-carousel');
  const editor = root.locator('[data-index="0"] input');
  await root.locator('.slick-current').waitFor();
  const original = await editor.elementHandle();
  const frames = [{ action: 'initial', ...await readFrame(page) }];

  await editor.fill('local draft');
  for (const action of [
    'grow-first', 'shrink-first', 'grow-inactive', 'go-second', 'grow-second', 'grow-former', 'go-first'
  ]) {
    await page.locator('#' + action).dispatchEvent('click');
    frames.push({ action, ...await readFrame(page) });
  }

  const sameEditor = await editor.evaluate((node, before) => node === before, original);
  return { frames, sameEditor };
}

/** Captures change callbacks with and without a viewport height change during the slide motion. */
export async function observeCarouselHeightMotion(page: Page, mode: CarouselHeightProfile) {
  const root = page.locator('#adaptive-carousel');
  const speed = carouselHeightSpeed(mode);
  await root.locator('.slick-current[data-index="0"]').waitFor();
  // Carousel schedules its initial goTo on mount. Observe a separate operation after it settles.
  await page.waitForTimeout(speed + 180);
  await page.locator('#go-second').dispatchEvent('click');
  await root.locator('.slick-current[data-index="1"]').waitFor();
  if (mode === 'motion-edit') {
    await page.locator('#grow-second').dispatchEvent('click');
  }

  await page.waitForTimeout(speed + 180);
  const frame = await readFrame(page);
  const journal = await page.locator('#height-events').textContent();
  const events = JSON.parse(journal ?? '[]') as (string | number)[][];
  return { ...frame, events };
}
