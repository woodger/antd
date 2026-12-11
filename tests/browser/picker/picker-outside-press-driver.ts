// Replays native presses and focus changes in pickers and their neighboring overlays.
import type { Locator, Page } from '@playwright/test';

const families = ['date', 'date-range', 'time', 'time-range'] as const;
const basic = [
  'cancel', 'tap', 'stopped', 'mousedown', 'contextmenu', 'mouse', 'focus-editor', 'focus-outside'
] as const;
const near = [
  'peer-cancel', 'peer-mouse', 'peer-tap', 'thumb-cancel', 'thumb-tap', 'range-mouse',
  'rail-cancel', 'rail-tap'
] as const;
const inPortal = [
  'peer-cancel', 'peer-mouse', 'peer-tap', 'focus-editor', 'focus-owned', 'restore-owned-focus',
  'move-focus-outside'
] as const;
type Step = typeof basic[number] | typeof near[number] | typeof inPortal[number]
  | 'neighbor-cancel' | 'neighbor-mouse' | 'neighbor-tap';

export interface PickerOutsideProfile {
  id: string;
  family: typeof families[number] | 'select';
  peer?: 'owned' | 'neighbors' | 'picker';
  accept?: boolean;
  steps: readonly Step[];
}

export const pickerOutsideProfiles: readonly PickerOutsideProfile[] = [
  ...families.flatMap((family): PickerOutsideProfile[] => [
    { id: family + '-base', family, steps: basic },
    { id: family + '-peer', family, peer: 'neighbors', steps: near },
    { id: family + '-owned', family, peer: 'owned', steps: inPortal },
    { id: family + '-accept', family, accept: true,
      steps: ['focus-editor', 'cancel', 'focus-outside'] }
  ]),
  { id: 'date-owned-accept', family: 'date', peer: 'owned', accept: true, steps: inPortal },
  { id: 'time-range-owned-accept', family: 'time-range', peer: 'owned',
    accept: true, steps: inPortal },
  { id: 'date-picker-peer', family: 'date', peer: 'picker',
    steps: ['neighbor-cancel', 'neighbor-mouse', 'neighbor-tap'] },
  { id: 'select-picker-peer', family: 'select', peer: 'picker',
    steps: ['neighbor-cancel', 'neighbor-mouse', 'neighbor-tap'] }
];

/** Confirms the coordinate hits the intended surface before dispatching a press. */
async function point(locator: Locator, proportion = 0.5) {
  const box = await locator.boundingBox();
  if (!box) throw new Error('No outside press target for ' + locator);

  const x = box.x + proportion * box.width;
  const y = box.y + box.height / 2;
  const canHit = await locator.evaluate((node, { x, y }) => {
    const hit = document.elementFromPoint(x, y);
    const range = node.closest('#picker-press-range');
    return (range ?? node).contains(hit);
  }, { x, y });
  if (!canHit) throw new Error('Outside target is obscured for ' + locator);
  return [x, y] as const;
}

/** Cancels the native tap before the browser can synthesize a mouse event. */
async function cancelTouch(page: Page, [x, y]: readonly [number, number]) {
  await page.evaluate(({ x, y }) => {
    const target = document.elementFromPoint(x, y);
    if (!target) throw new Error('Missing touch hit target');
    target.addEventListener('touchstart', event => event.preventDefault(), {
      capture: true, passive: false, once: true
    });
  }, { x, y });
  await page.touchscreen.tap(x, y);
}

/** Uses actual mouse and touch when event propagation is part of the contract. */
async function press(page: Page, profile: PickerOutsideProfile, step: Step) {
  const outside = page.locator('#picker-press-outside');
  const peer = page.locator('#picker-press-peer');
  const rail = page.locator('#picker-press-range .ant-slider-rail');
  const thumb = page.locator('#picker-press-range .ant-slider-handle').first();
  const neighbor = page.locator('.picker-press-neighbor .ant-picker-header-next-btn').first();
  switch (step) {
    case 'cancel': return cancelTouch(page, await point(outside));
    case 'tap': return page.touchscreen.tap(...await point(outside));
    case 'mouse': return page.mouse.click(...await point(outside));
    case 'peer-cancel': return cancelTouch(page, await point(peer));
    case 'peer-tap': return page.touchscreen.tap(...await point(peer));
    case 'peer-mouse': return page.mouse.click(...await point(peer));
    case 'thumb-cancel': return cancelTouch(page, await point(thumb));
    case 'thumb-tap': return page.touchscreen.tap(...await point(thumb));
    case 'rail-cancel': return cancelTouch(page, await point(rail, 0.11));
    case 'rail-tap': return page.touchscreen.tap(...await point(rail, 0.89));
    case 'range-mouse': return page.mouse.click(...await point(thumb));
    case 'neighbor-cancel': return cancelTouch(page, await point(neighbor));
    case 'neighbor-mouse': return page.mouse.click(...await point(neighbor));
    case 'neighbor-tap': return page.touchscreen.tap(...await point(neighbor));
    case 'focus-editor': {
      const fields = page.locator('#picker-press-stage input');
      return (profile.family.endsWith('-range') ? fields.last() : fields.first()).focus();
    }
    case 'focus-outside': return page.locator('#picker-press-focus').click();
    case 'focus-owned': return peer.focus();
    case 'move-focus-outside': return page.locator('#picker-press-focus').focus();
    case 'restore-owned-focus':
      return page.evaluate(() => {
        document.getElementById('picker-press-focus')?.focus();
        document.getElementById('picker-press-peer')?.focus();
      });
    case 'stopped':
      await outside.evaluate(node => node.addEventListener('mousedown', event => {
        event.preventDefault();
        event.stopPropagation();
      }, { once: true }));
      return page.mouse.click(...await point(outside));
    case 'contextmenu':
    case 'mousedown':
      return outside.dispatchEvent(step, { bubbles: true, composed: true, cancelable: true });
  }
}

/** Waits for deferred close and reads the panel, editor values and callback order. */
async function frame(page: Page) {
  await page.clock.runFor(180);
  return page.evaluate(() => {
    const panel = document.querySelector('.picker-press-primary');
    const editors = [...document.querySelectorAll<HTMLInputElement>('#picker-press-stage input')];
    const active = document.activeElement;
    const index = active instanceof HTMLInputElement ? editors.indexOf(active) : -1;
    const focus = index >= 0 ? 'editor-' + index
      : active?.getAttribute('aria-label') || active?.id || active?.getAttribute('class') || '';
    const events = document.getElementById('picker-press-events')?.textContent ?? '[]';
    const hidden = panel && [...panel.classList].some(name => name.endsWith('-dropdown-hidden'));
    const visible = Boolean(panel && !hidden
      && panel.checkVisibility({ visibilityProperty: true }));
    return {
      visible,
      focus,
      values: editors.map(editor => editor.value),
      events: JSON.parse(events) as string[]
    };
  });
}

/** Records each intermediate state for comparison with the pinned React capture. */
export async function observePickerOutsidePress(page: Page, profile: PickerOutsideProfile) {
  await page.locator('.picker-press-primary').waitFor();
  if (profile.peer === 'owned') {
    const separate = await page.locator('#picker-press-peer').evaluate(node =>
      !node.closest('.picker-press-primary'));
    if (!separate) throw new Error('The owned popover must use a separate portal');
  }

  const frames = [await frame(page)];
  for (const step of profile.steps) {
    await press(page, profile, step);
    frames.push(await frame(page));
  }
  return frames;
}
