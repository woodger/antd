// Replays the palette's outside presses and hover transitions with native input.
import type { Locator, Page } from '@playwright/test';

const outside = [
  'cancel-outside', 'tap-outside', 'stopped', 'mousedown', 'contextmenu', 'mouse-outside',
  'mouse-inside', 'right-outside'
] as const;
const peers = [
  'cancel-peer', 'mouse-peer', 'tap-peer', 'cancel-thumb', 'tap-thumb', 'mouse-thumb',
  'cancel-rail', 'tap-rail'
] as const;
const owned = ['cancel-peer', 'mouse-peer', 'tap-peer', 'owned-contextmenu'] as const;
type Step = typeof outside[number] | typeof peers[number] | typeof owned[number]
  | 'move-inside' | 'move-peer' | 'move-outside' | 'move-trigger' | 'settle'
  | 'move-trigger-early' | 'mousedown-early' | 'mouse-outside-early'
  | 'calendar-cancel' | 'calendar-mouse' | 'calendar-tap';

export interface ColorPickerOutsideProfile {
  id: string;
  trigger: 'click' | 'hover';
  peer?: 'neighbors' | 'owned' | 'calendar';
  accept?: true;
  steps: readonly Step[];
}

export const colorPickerOutsideProfiles: readonly ColorPickerOutsideProfile[] = [
  { id: 'click-outside', trigger: 'click', steps: outside },
  { id: 'hover-outside', trigger: 'hover', steps: outside },
  { id: 'click-peer', trigger: 'click', peer: 'neighbors', steps: peers },
  { id: 'hover-peer', trigger: 'hover', peer: 'neighbors', steps: peers },
  { id: 'click-owned', trigger: 'click', peer: 'owned', steps: owned },
  { id: 'hover-owned', trigger: 'hover', peer: 'owned', steps: owned },
  { id: 'click-accept', trigger: 'click', accept: true,
    steps: ['cancel-outside', 'tap-outside', 'mouse-outside'] },
  { id: 'owned-accept', trigger: 'click', peer: 'owned', accept: true,
    steps: ['mouse-peer', 'tap-peer', 'tap-outside'] },
  { id: 'hover-travel', trigger: 'hover', peer: 'owned', accept: true,
    steps: ['move-inside', 'move-peer', 'move-outside', 'settle'] },
  { id: 'pending-enter', trigger: 'hover', accept: true,
    steps: ['move-trigger-early', 'mousedown-early', 'settle'] },
  { id: 'pending-leave', trigger: 'hover',
    steps: ['move-trigger', 'mouse-outside-early', 'settle'] },
  { id: 'neighbor-calendar', trigger: 'click', peer: 'calendar',
    steps: ['calendar-cancel', 'calendar-mouse', 'calendar-tap'] }
];

/** Confirms that an actual hit reaches the intended popup, including a native range input. */
async function point(locator: Locator, proportion = 0.5) {
  const bounds = await locator.boundingBox();
  if (!bounds) throw new Error('Missing outside press target for ' + locator);

  const x = bounds.x + proportion * bounds.width;
  const y = bounds.y + bounds.height / 2;
  const hit = await locator.evaluate((node, { x, y }) => {
    const target = node.ownerDocument.elementFromPoint(x, y);
    const range = node.closest('#color-press-range');
    return (range ?? node).contains(target);
  }, { x, y });
  if (!hit) throw new Error('Outside press target is obscured for ' + locator);

  return [x, y] as const;
}

/** Cancels the browser compatibility mouse events for one real touch. */
async function cancelTouch(page: Page, [x, y]: readonly [number, number]) {
  await page.evaluate(({ x, y }) => {
    const target = document.elementFromPoint(x, y);
    if (!target) throw new Error('Missing canceled touch target');

    target.addEventListener('touchstart', event => event.preventDefault(), {
      capture: true, passive: false, once: true
    });
  }, { x, y });
  await page.touchscreen.tap(x, y);
}

/** Replays the press or hover while leaving timing under the browser clock. */
async function act(page: Page, step: Step) {
  const target = page.locator('#color-press-outside');
  const peer = page.locator('#color-press-peer');
  const inside = page.locator('#color-press-inside');
  const trigger = page.locator('#color-press-trigger');
  const rail = page.locator('#color-press-range .ant-slider-rail');
  const thumb = page.locator('#color-press-range .ant-slider-handle').first();
  const calendar = page.locator('.color-press-calendar .ant-picker-header-next-btn').first();

  switch (step) {
    case 'cancel-outside': return cancelTouch(page, await point(target));
    case 'tap-outside': return page.touchscreen.tap(...await point(target));
    case 'mouse-outside':
    case 'mouse-outside-early':
      return page.mouse.click(...await point(target));
    case 'right-outside':
      return page.mouse.click(...await point(target), { button: 'right' });
    case 'mouse-inside': return page.mouse.click(...await point(inside));
    case 'cancel-peer': return cancelTouch(page, await point(peer));
    case 'mouse-peer': return page.mouse.click(...await point(peer));
    case 'tap-peer': return page.touchscreen.tap(...await point(peer));
    case 'cancel-thumb': return cancelTouch(page, await point(thumb));
    case 'tap-thumb': return page.touchscreen.tap(...await point(thumb));
    case 'mouse-thumb': return page.mouse.click(...await point(thumb));
    case 'cancel-rail': return cancelTouch(page, await point(rail, 0.11));
    case 'tap-rail': return page.touchscreen.tap(...await point(rail, 0.89));
    case 'calendar-cancel': return cancelTouch(page, await point(calendar));
    case 'calendar-mouse': return page.mouse.click(...await point(calendar));
    case 'calendar-tap': return page.touchscreen.tap(...await point(calendar));
    case 'move-inside': return page.mouse.move(...await point(inside));
    case 'move-peer': return page.mouse.move(...await point(peer));
    case 'move-outside': return page.mouse.move(...await point(target));
    case 'move-trigger':
    case 'move-trigger-early':
      return page.mouse.move(...await point(trigger));
    case 'stopped':
      await target.evaluate(node => node.addEventListener('mousedown', event => {
        event.preventDefault();
        event.stopPropagation();
      }, { once: true }));
      return page.mouse.click(...await point(target));
    case 'contextmenu':
    case 'owned-contextmenu':
      return (step === 'contextmenu' ? target : peer).dispatchEvent('contextmenu', {
        bubbles: true, composed: true, cancelable: true
      });
    case 'mousedown':
    case 'mousedown-early':
      return target.dispatchEvent('mousedown', { bubbles: true, composed: true, cancelable: true });
    case 'settle':
      return;
  }
}

/** Captures actual visibility, native focus and both public interaction journals. */
async function readFrame(page: Page) {
  return page.evaluate(() => {
    const panel = document.querySelector('.color-press-primary');
    const nativeFocus = document.activeElement;
    const focus = nativeFocus?.id || nativeFocus?.getAttribute('aria-label') || '';
    const requests = document.getElementById('color-press-requests');
    const actions = document.getElementById('color-press-actions');
    if (!requests || !actions) throw new Error('Missing palette press journal');

    return {
      visible: Boolean(panel?.checkVisibility({ visibilityProperty: true })),
      focus,
      requests: JSON.parse(requests.textContent ?? '[]') as boolean[],
      actions: JSON.parse(actions.textContent ?? '[]') as string[]
    };
  });
}

/** Runs each gesture against the mounted public ColorPicker. */
export async function observeColorPickerOutsidePress(page: Page, profile: ColorPickerOutsideProfile) {
  await page.locator('.color-press-primary').waitFor();
  if (profile.peer === 'owned') {
    const portaled = await page.locator('#color-press-peer').evaluate(node =>
      !node.closest('.color-press-primary'));
    if (!portaled) throw new Error('The nested popover must use a separate portal');
  }

  await page.clock.runFor(160);
  const frames = [await readFrame(page)];
  for (const step of profile.steps) {
    await act(page, step);
    // Observe outside dismissal before the pending hover delay can expire.
    const early = step.endsWith('-early') || step === 'move-outside';
    await page.clock.runFor(early ? 28 : 160);
    frames.push(await readFrame(page));
  }
  return frames;
}
