// Compares the native press phases, popup ownership, and focus for rc-select delegates.
import type { Locator, Page } from '@playwright/test';

const families = ['select', 'auto-complete', 'tree-select', 'cascader'] as const;
const presses = [
  'cancel', 'tap', 'stopped', 'mousedown', 'contextmenu', 'inside', 'mouse'
] as const;
const peerPresses = ['peer-mouse', 'peer-cancel', 'peer-tap'] as const;
const focusMove = ['focus-field', 'focusable'] as const;
const rangePresses = ['range', 'cancel-rail', 'tap-rail'] as const;

type Step = typeof presses[number] | typeof peerPresses[number] | typeof focusMove[number]
  | typeof rangePresses[number] | 'peer-select-mouse' | 'peer-select-tap'
  | 'peer-selector-cancel' | 'peer-selector-mouse' | 'peer-selector-tap';

export interface ChoiceOutsideProfile {
  id: string;
  family: typeof families[number];
  editor?: 'root' | 'input';
  accept?: boolean;
  peer?: 'tooltip' | 'select' | 'selector';
  range?: boolean;
  owned?: boolean;
  steps: readonly Step[];
}

export const choiceOutsideProfiles: readonly ChoiceOutsideProfile[] = [
  ...families.flatMap((family): ChoiceOutsideProfile[] => [
    { id: `${family}-base`, family, steps: [...presses, ...focusMove] },
    { id: `${family}-root`, family, editor: 'root', steps: [...presses, ...focusMove] },
    { id: `${family}-input`, family, editor: 'input', steps: presses },
    { id: `${family}-accept`, family, accept: true, steps: ['focus-field', 'cancel', 'focusable'] },
    { id: `${family}-peer`, family, peer: 'tooltip', steps: peerPresses }
  ]),
  { id: 'select-owned-base', family: 'select', owned: true, steps: peerPresses },
  { id: 'select-owned-root', family: 'select', editor: 'root', owned: true, steps: peerPresses },
  { id: 'select-other-select-base', family: 'select', peer: 'select',
    steps: ['peer-select-mouse', 'peer-select-tap'] },
  { id: 'select-other-select-root', family: 'select', editor: 'root', peer: 'select',
    steps: ['peer-select-mouse', 'peer-select-tap'] },
  { id: 'select-other-selector-base', family: 'select', peer: 'selector',
    steps: ['peer-selector-cancel', 'peer-selector-mouse', 'peer-selector-tap'] },
  { id: 'select-other-selector-root', family: 'select', editor: 'root', peer: 'selector',
    steps: ['peer-selector-cancel', 'peer-selector-mouse', 'peer-selector-tap'] },
  { id: 'select-range-base', family: 'select', range: true, steps: rangePresses },
  { id: 'select-range-root', family: 'select', editor: 'root', range: true, steps: rangePresses },
  { id: 'select-range-focus', family: 'select', range: true,
    steps: ['focus-field', 'cancel-rail', 'tap-rail'] }
];

/** Lets Chromium dispatch an actual press at the current rendered element. */
async function point(locator: Locator, horizontal = 0.5) {
  const box = await locator.boundingBox();
  if (!box) {
    throw new Error('Cannot hit the choice press target');
  }
  return [box.x + horizontal * box.width, box.y + 0.5 * box.height] as const;
}

/** Cancels the hit target so the contact should produce no compatibility mouse event. */
async function cancelTouch(page: Page, [x, y]: readonly [number, number]) {
  await page.evaluate(({ x, y }) => {
    const target = document.elementFromPoint(x, y);
    if (!target) throw new Error('Missing choice touch target');

    target.addEventListener('touchstart', event => event.preventDefault(), {
      capture: true, passive: false, once: true
    });
  }, { x, y });

  await page.touchscreen.tap(x, y);
}

/** Sends native mouse, touch and focus actions, plus isolated requests for each mouse event. */
async function press(page: Page, step: Step) {
  const outside = page.locator('#choice-outside-target');
  const peer = page.locator('#choice-outside-peer');
  const field = page.locator('#choice-outside-stage input, #choice-outside-stage button').first();
  const rail = page.locator('#choice-outside-range .ant-slider-rail');
  const thumb = page.locator('#choice-outside-range .ant-slider-handle').first();
  const otherChoice = page.locator('.choice-peer-select .ant-select-item-option').first();
  const otherSelection = page.locator(
    '#choice-outside-peer-stage .ant-select-selection-item-content'
  );

  switch (step) {
    case 'cancel': return cancelTouch(page, await point(outside));
    case 'peer-cancel': return cancelTouch(page, await point(peer));
    case 'peer-selector-cancel': return cancelTouch(page, await point(otherSelection));
    case 'tap': return page.touchscreen.tap(...await point(outside));
    case 'peer-tap': return page.touchscreen.tap(...await point(peer));
    case 'peer-select-tap': return page.touchscreen.tap(...await point(otherChoice));
    case 'peer-selector-tap': return page.touchscreen.tap(...await point(otherSelection));
    case 'mouse': return page.mouse.click(...await point(outside));
    case 'peer-mouse': return page.mouse.click(...await point(peer));
    case 'peer-select-mouse': return page.mouse.click(...await point(otherChoice));
    case 'peer-selector-mouse': return page.mouse.click(...await point(otherSelection));
    case 'range': return page.mouse.click(...await point(thumb));
    case 'cancel-rail': return cancelTouch(page, await point(rail, 0.09));
    case 'tap-rail': return page.touchscreen.tap(...await point(rail, 0.92));
    case 'focus-field': return field.focus();
    case 'focusable': return page.locator('#choice-outside-focus').click();
    case 'inside':
      await page.locator('#choice-outside-inside').dispatchEvent('mousedown', {
        bubbles: true, cancelable: true, composed: true
      });
      return;
    case 'mousedown':
    case 'contextmenu':
      await outside.dispatchEvent(step, { bubbles: true, cancelable: true, composed: true });
      return;
    case 'stopped':
      await outside.evaluate(target => target.addEventListener('mousedown', event => {
        event.preventDefault();
        event.stopPropagation();
      }, { once: true }));
      return page.mouse.click(...await point(outside));
  }
}

/** Flushes the timer and message close paths after each native event. */
async function readFrame(page: Page) {
  await page.clock.runFor(120);
  return page.evaluate(async () => {
    await new Promise<void>(resolve => {
      const channel = new MessageChannel();
      channel.port1.onmessage = () => {
        channel.port1.close();
        channel.port2.close();
        resolve();
      };
      channel.port2.postMessage(null);
    });

    const panel = document.querySelector('#choice-outside-inside')?.closest(
      '.ant-select-dropdown, .ant-cascader-dropdown, .ant-tree-select-dropdown'
    );
    const active = document.activeElement;
    const focus = active?.closest('#choice-outside-stage') ? 'field'
      : active?.getAttribute('aria-label') || active?.id || '';
    const journal = document.getElementById('choice-outside-events')?.textContent ?? '[]';
    const hidden = panel && [...panel.classList].some(name => name.endsWith('-dropdown-hidden'));
    const visible = Boolean(panel && !hidden && panel.checkVisibility({ visibilityProperty: true }));
    return { visible, focus, events: JSON.parse(journal) as string[] };
  });
}

/** Reads the same set of visibility requests and focus transfers for both packages. */
export async function observeChoiceOutsidePress(page: Page, profile: ChoiceOutsideProfile) {
  const inside = page.locator('#choice-outside-inside');
  await inside.waitFor();
  if (profile.owned) {
    const portaled = await page.locator('#choice-outside-peer').evaluate(target =>
      !target.closest('.ant-select-dropdown'));
    if (!portaled) throw new Error('The owned tooltip must use its own portal');
  }

  const frames = [await readFrame(page)];
  for (const step of profile.steps) {
    await press(page, step);
    frames.push(await readFrame(page));
  }
  return frames;
}
