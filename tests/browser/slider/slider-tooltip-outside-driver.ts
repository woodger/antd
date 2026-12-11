// Compares visibility requests from the thumb and its surrounding press surface.
import type { Locator, Page } from '@playwright/test';

type Action = 'hover' | 'focus' | 'click';
const outsideSteps = ['cancel-tap', 'tap-outside', 'press-outside', 'context-outside'] as const;
const rangeSteps = [
  'tap-first', 'tap-last', 'press-first', 'press-last', 'tap-rail', 'press-rail', ...outsideSteps
] as const;
type Step = typeof rangeSteps[number] | 'press-other' | 'focus' | 'blur';

export interface SliderTooltipOutsideProfile {
  id: string;
  range?: true;
  otherRange?: true;
  shared?: true;
  accept?: true;
  open?: boolean;
  trigger?: readonly Action[];
  provider?: readonly Action[];
  action?: readonly Action[];
  showAction?: readonly Action[];
  hideAction?: readonly Action[];
  mask?: true;
  steps: readonly Step[];
}

export const sliderTooltipOutsideProfiles = [
  { id: 'range-hover', range: true, steps: rangeSteps },
  { id: 'range-provider-hover-focus', range: true, provider: ['hover', 'focus'], steps: rangeSteps },
  { id: 'range-click', range: true, trigger: ['click'], steps: rangeSteps },
  { id: 'range-direct-hover', range: true, action: ['hover'], steps: rangeSteps },
  { id: 'range-accepts-close', range: true, accept: true, steps: ['tap-first'] },
  { id: 'other-range', otherRange: true, provider: ['hover'], steps: ['press-other'] },
  { id: 'shared-other-range', otherRange: true, shared: true, provider: ['hover'],
    steps: ['press-other', ...outsideSteps] },
  { id: 'single-provider-hover', provider: ['hover'], steps: outsideSteps },
  { id: 'single-independent-close', showAction: ['focus'], hideAction: ['hover'], steps: outsideSteps },
  { id: 'single-focus', provider: ['focus'], open: false, accept: true,
    steps: ['focus', ...outsideSteps, 'blur'] },
  { id: 'single-locked-mask', trigger: ['hover'], mask: true, steps: outsideSteps }
] as const satisfies readonly SliderTooltipOutsideProfile[];

/** Measures a real gesture at the center of the current control. */
async function center(target: Locator) {
  const bounds = await target.boundingBox();
  if (!bounds) {
    throw new Error('Missing Slider tooltip press target');
  }

  return [bounds.x + bounds.width / 2, bounds.y + bounds.height / 2] as const;
}

/** Leaves the browser in charge of compatibility mouse events, including canceled touches. */
async function press(page: Page, step: Step) {
  const outside = page.locator('#slider-outside-button');
  const slider = page.locator('#slider-outside-owner');
  const first = slider.locator('.ant-slider-handle').first();
  const last = slider.locator('.ant-slider-handle').last();
  const rail = slider.locator('.ant-slider-rail');

  switch (step) {
    case 'tap-first': return page.touchscreen.tap(...await center(first));
    case 'tap-last': return page.touchscreen.tap(...await center(last));
    case 'tap-rail': return page.touchscreen.tap(...await center(rail));
    case 'press-first': return page.mouse.click(...await center(first));
    case 'press-last': return page.mouse.click(...await center(last));
    case 'press-rail': return page.mouse.click(...await center(rail));
    case 'press-other': {
      const other = page.locator('#slider-outside-other .ant-slider-handle').first();
      return page.mouse.click(...await center(other));
    }
    case 'cancel-tap':
      await outside.evaluate(node => {
        node.addEventListener('touchstart', event => event.preventDefault(), {
          once: true, passive: false
        });
      });
      return page.touchscreen.tap(...await center(outside));
    case 'tap-outside': return page.touchscreen.tap(...await center(outside));
    case 'press-outside': return page.mouse.click(...await center(outside));
    case 'context-outside':
      return outside.evaluate(node => {
        const event = new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2 });
        node.dispatchEvent(event);
      });
    case 'focus':
      await page.locator('#slider-outside-before').focus();
      return page.keyboard.press('Tab');
    case 'blur': return outside.focus();
  }
}

/** Reads each panel's visibility, focus and the public journal after the press has settled. */
function readFrame(page: Page) {
  return page.evaluate(() => {
    const journal = document.querySelector('#slider-outside-events');
    const active = document.activeElement;
    const panels = [...document.querySelectorAll<HTMLElement>('.ant-slider-tooltip')]
      .filter(panel => panel.getClientRects().length && getComputedStyle(panel).visibility === 'visible');

    return {
      focus: active?.getAttribute('aria-label') || active?.id || '',
      visible: panels.map(panel => panel.innerText.trim()).sort(),
      requests: JSON.parse(journal?.textContent ?? '[]') as boolean[]
    };
  });
}

/** Pauses delay and motion clocks before either framework mounts the fixture. */
export async function pauseSliderTooltipOutsideClock(page: Page) {
  const initial = new Date('2026-01-01T00:00:00Z');
  const paused = new Date('2026-01-01T00:00:01Z');
  await page.clock.install({ time: initial });
  await page.clock.pauseAt(paused);
}

/** Keeps press order and the visibility owner's accept or reject decision in the same trace. */
export async function observeSliderTooltipOutside(page: Page, profile: SliderTooltipOutsideProfile) {
  await page.locator('#slider-outside-events').waitFor({ state: 'attached' });
  await page.clock.runFor(240);
  const frames = [await readFrame(page)];

  for (const step of profile.steps) {
    await press(page, step);
    await page.clock.runFor(240);
    frames.push(await readFrame(page));
  }

  return frames;
}
