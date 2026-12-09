import type { Locator, Page } from '@playwright/test';

export const sliderTriggerProfiles = [
  'single', 'pinned-range', 'active-range', 'empty', 'disabled',
  'touch-single', 'touch-range', 'replace', 'remove', 'unpin'
] as const;
export type SliderTriggerProfile = typeof sliderTriggerProfiles[number];
export type SliderTriggerEventName = 'enter' | 'leave' | 'down' | 'click' | 'context'
  | 'touch' | 'focus' | 'blur';
export type SliderTriggerEntry =
  | { event: 'request'; open: boolean; }
  | {
    event: SliderTriggerEventName;
    listener: string;
    type: string;
    value: number;
    handle: boolean;
    native: boolean;
    prevented: boolean;
    connected: boolean;
  };
export type SliderTriggerFrame = { values: number[]; events: SliderTriggerEntry[]; };

const pressEvents = ['down', 'click', 'touch'] as const;

/** Points at the visible thumb, independent of how much of the rail its native input covers. */
async function center(locator: Locator) {
  const box = await locator.boundingBox();
  if (!box) throw new Error('Missing Slider thumb');

  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

/** Sends a genuine MouseEvent to the semantic control without a browser context menu. */
async function contextMenu(control: Locator) {
  await control.evaluate(node => {
    const event = new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2 });
    node.dispatchEvent(event);
  });
}

/** Exercises physical gestures, semantic input actions, and synchronous ownership updates. */
export async function observeSliderTriggerEvents(page: Page, profile: SliderTriggerProfile) {
  const root = page.locator('.ant-slider');
  const thumb = page.locator('.ant-slider-handle').first();
  const first = page.getByRole('slider').first();
  const output = page.locator('#slider-events-output');
  const outside = page.locator('#slider-events-outside');
  const frames: Record<string, SliderTriggerFrame> = {};
  let offset = 0;

  await first.waitFor({ state: 'visible' });
  const box = await root.boundingBox();
  if (!box) throw new Error('Missing Slider rail');
  const rail = { x: box.x + box.width * 0.85, y: box.y + box.height / 2 };

  /** Records events from one action together with the value after the render settles. */
  async function step(
    name: string,
    action: () => Promise<unknown>,
    included?: readonly SliderTriggerEntry['event'][]
  ) {
    await action();
    const { values, journal } = await output.evaluate(async node => {
      const rendered = new Promise<void>(resolve => {
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
      });
      await rendered;
      const controls = document.querySelectorAll('.ant-slider [role="slider"], .ant-slider input[type="range"]');
      return {
        values: Array.from(controls, handle => Number(handle.getAttribute('aria-valuenow'))),
        journal: JSON.parse(node.textContent ?? '[]') as SliderTriggerEntry[]
      };
    });
    const events = journal.slice(offset);
    frames[name] = { values, events: included ? events.filter(entry => included.includes(entry.event)) : events };
    offset = journal.length;
  }

  /** Clicks the native control as a keyboard or script can, with no screen coordinates. */
  function activate() {
    return first.evaluate(node => {
      if (node instanceof HTMLElement) node.click();
    });
  }

  if (profile === 'replace' || profile === 'remove') {
    await step('during-request', activate);
    if (profile === 'replace') await step('after-replacement', activate);
    else await first.waitFor({ state: 'detached' });
    return frames;
  }

  if (profile === 'unpin') {
    await step('pinned-click', activate);
    await step('unpin', () => page.locator('#slider-events-unpin').dispatchEvent('click'));
    await step('unpinned-click', activate);
    return frames;
  }

  if (profile.startsWith('touch')) {
    const point = await center(thumb);
    // Keep press notifications independent of incidental hover and focus while the handle moves.
    await step('tap-thumb', () => page.touchscreen.tap(point.x, point.y), pressEvents);
    await step('tap-track', () => page.touchscreen.tap(rail.x, rail.y), pressEvents);
    return frames;
  }

  const point = await center(thumb);
  await step('hover-track', () => page.mouse.move(rail.x, rail.y));
  await step('enter-thumb', () => page.mouse.move(point.x, point.y));
  await step('leave-to-track', () => page.mouse.move(rail.x, rail.y));
  await step('focus', () => first.focus());
  if (profile !== 'disabled' && profile !== 'empty') {
    await step('keyboard', () => first.press('ArrowRight'));
  }
  await step('blur', () => outside.focus());
  await step('activate', activate);
  await step('context', () => contextMenu(first));
  if (profile === 'disabled' || profile === 'empty') return frames;

  const updated = await center(thumb);
  await step('enter-before-press', () => page.mouse.move(updated.x, updated.y));
  await step('press-thumb', async () => {
    await page.mouse.down();
    await page.mouse.up();
  }, ['down', 'focus', 'click']);
  await step('drag-thumb', async () => {
    const from = await center(thumb);
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(from.x + 55, from.y, { steps: 4 });
    await page.mouse.up();
  }, ['down']);
  await step('press-track', () => page.mouse.click(rail.x, rail.y), pressEvents);
  return frames;
}
