// Replays native press, cancel and focus paths against both overlay implementations.
import type { Locator, Page } from '@playwright/test';

type Family = 'tooltip' | 'popover' | 'popconfirm' | 'typography' | 'dropdown' | 'tabs-more';
type Trigger = 'hover' | 'click' | 'focus' | 'contextMenu';
type RangeTouchStep = 'cancel-thumb' | 'tap-thumb' | 'cancel-rail' | 'tap-rail';
type Step = typeof outsidePresses[number] | 'inside' | 'range' | 'focus' | 'blur'
  | 'cancel-peer' | 'mouse-peer' | 'tap-peer' | 'right' | 'right-peer'
  | 'focus-inside' | 'focusable-outside' | RangeTouchStep;

const outsidePresses = ['cancel-tap', 'tap', 'mousedown', 'contextmenu', 'mouse'] as const;
const rangePresses = [...outsidePresses, 'inside', 'range'] as const;
const peerPresses = ['cancel-peer', 'mouse-peer', 'tap-peer'] as const;
const focusSteps = ['focus', ...outsidePresses, 'blur'] as const;
const menuPresses = [
  ...rangePresses, ...peerPresses, 'right', 'right-peer', 'focus-inside', 'focusable-outside'
] as const;
const rangeTouchPresses = [
  'focus-inside', 'cancel-thumb', 'focus-inside', 'tap-thumb',
  'focus-inside', 'cancel-rail', 'focus-inside', 'tap-rail'
] as const;

interface PressOptions {
  id: string;
  provider?: readonly Trigger[];
  hideAction?: readonly Trigger[];
  accept?: true;
  range?: true;
  shared?: true;
  peer?: true;
  ownedPeer?: true;
  lockedMask?: true;
  steps: readonly Step[];
}

export type OutsidePressProfile = PressOptions & (
  | { family: 'dropdown'; trigger?: readonly Exclude<Trigger, 'focus'>[] }
  | { family: Exclude<Family, 'dropdown'>; trigger?: readonly Trigger[] }
);

export const outsidePressProfiles = [
  { id: 'tooltip-click', family: 'tooltip', trigger: ['click'], range: true, steps: rangePresses },
  { id: 'tooltip-provider-hover', family: 'tooltip', provider: ['hover'], steps: outsidePresses },
  { id: 'tooltip-native', family: 'tooltip', steps: outsidePresses },
  { id: 'tooltip-empty', family: 'tooltip', trigger: [], steps: outsidePresses },
  { id: 'tooltip-focus', family: 'tooltip', trigger: ['focus'], steps: focusSteps },
  {
    id: 'tooltip-shared', family: 'tooltip', trigger: ['click'], shared: true,
    range: true, steps: rangePresses
  },
  {
    id: 'tooltip-locked-mask', family: 'tooltip', trigger: ['click'],
    lockedMask: true, steps: outsidePresses
  },
  { id: 'tooltip-peer', family: 'tooltip', trigger: ['click'], peer: true, steps: peerPresses },
  { id: 'popover-click', family: 'popover', trigger: ['click'], range: true, steps: rangePresses },
  { id: 'popover-provider-hover', family: 'popover', provider: ['hover'], steps: outsidePresses },
  { id: 'popover-native', family: 'popover', steps: outsidePresses },
  { id: 'popover-focus', family: 'popover', provider: ['focus'], steps: focusSteps },
  {
    id: 'popover-empty-hide', family: 'popover', trigger: ['hover'], hideAction: [],
    steps: outsidePresses
  },
  { id: 'popover-peer', family: 'popover', trigger: ['click'], peer: true, steps: peerPresses },
  { id: 'popconfirm-default', family: 'popconfirm', range: true, steps: rangePresses },
  { id: 'popconfirm-provider-hover', family: 'popconfirm', provider: ['hover'], steps: outsidePresses },
  { id: 'popconfirm-accepted-close', family: 'popconfirm', trigger: ['click'], accept: true,
    steps: ['cancel-tap', 'tap'] },
  { id: 'typography-click', family: 'typography', trigger: ['click'], range: true, steps: rangePresses },
  { id: 'typography-provider-hover', family: 'typography', provider: ['hover'], steps: outsidePresses },
  { id: 'dropdown-click', family: 'dropdown', trigger: ['click'], range: true, peer: true,
    steps: menuPresses },
  { id: 'dropdown-hover', family: 'dropdown', trigger: ['hover'], steps: outsidePresses },
  { id: 'dropdown-context', family: 'dropdown', trigger: ['contextMenu'], steps: outsidePresses },
  { id: 'dropdown-explicit-click', family: 'dropdown', trigger: ['hover'], hideAction: ['click'],
    steps: outsidePresses },
  { id: 'dropdown-empty', family: 'dropdown', trigger: [],
    steps: ['focus-inside', ...outsidePresses, 'focusable-outside'] },
  { id: 'dropdown-empty-hide', family: 'dropdown', trigger: ['click'], hideAction: [],
    steps: outsidePresses },
  { id: 'dropdown-accept', family: 'dropdown', trigger: ['click'], accept: true,
    steps: ['focus-inside', 'cancel-tap', 'focusable-outside'] },
  { id: 'dropdown-owned', family: 'dropdown', trigger: ['click'], ownedPeer: true,
    steps: peerPresses },
  { id: 'dropdown-locked-mask', family: 'dropdown', trigger: ['click'], lockedMask: true,
    steps: outsidePresses },
  { id: 'tabs-more-click', family: 'tabs-more', trigger: ['click'], range: true, peer: true,
    steps: menuPresses },
  { id: 'tabs-more-hover', family: 'tabs-more', trigger: ['hover'], range: true, peer: true,
    steps: [...outsidePresses, 'range', ...peerPresses] },
  { id: 'tabs-more-context', family: 'tabs-more', trigger: ['contextMenu'], steps: outsidePresses },
  { id: 'tabs-more-empty', family: 'tabs-more', trigger: [], steps: outsidePresses },
  { id: 'tabs-more-accept', family: 'tabs-more', trigger: ['click'], accept: true,
    steps: ['cancel-tap', 'tap'] },
  { id: 'tabs-more-owned', family: 'tabs-more', trigger: ['click'], ownedPeer: true,
    steps: peerPresses },
  { id: 'tabs-more-locked-mask', family: 'tabs-more', trigger: ['click'], lockedMask: true,
    steps: outsidePresses },
  { id: 'dropdown-range-touch', family: 'dropdown', trigger: ['click'], range: true,
    steps: rangeTouchPresses },
  { id: 'tabs-more-range-touch', family: 'tabs-more', trigger: ['click'], range: true,
    steps: rangeTouchPresses }
] as const satisfies readonly OutsidePressProfile[];

/** Uses actual target bounds for the browser's mouse and touch dispatch. */
async function center(target: Locator, horizontal = 0.5) {
  const bounds = await target.boundingBox();
  if (!bounds) {
    throw new Error('Missing overlay press target');
  }

  return [bounds.x + bounds.width * horizontal, bounds.y + bounds.height / 2] as const;
}

/** Cancels the contact before the browser can synthesize a compatibility mouse press. */
async function cancelTap(page: Page, target: Locator) {
  await target.evaluate(node => {
    node.addEventListener('touchstart', event => event.preventDefault(), { passive: false, once: true });
  });
  await page.touchscreen.tap(...await center(target));
}

/** Cancels the hit target on the range rail or input after the native pointer press begins. */
async function touchRange(page: Page, step: RangeTouchStep) {
  const range = page.locator('#outside-press-range');
  const thumb = step === 'cancel-thumb' || step === 'tap-thumb';
  const cancel = step === 'cancel-thumb' || step === 'cancel-rail';
  const target = range.locator(thumb ? '.ant-slider-handle' : '.ant-slider-rail').first();
  const horizontal = thumb ? 0.5 : cancel ? 0.1 : 0.9;
  const [x, y] = await center(target, horizontal);
  if (cancel) {
    await page.evaluate(({ x, y }) => {
      const pressed = document.elementFromPoint(x, y);
      if (!pressed?.closest('#outside-press-range')) throw new Error('Missing range press target');

      pressed.addEventListener('touchstart', event => event.preventDefault(), {
        capture: true, once: true, passive: false
      });
    }, { x, y });
  }

  await page.touchscreen.tap(x, y);
}

/** Exercises actual presses and isolated mouse events, including a keyboard context menu. */
async function press(page: Page, step: Step) {
  const outside = page.locator('#outside-press-control');
  const peer = page.locator('#outside-press-peer');
  switch (step) {
    case 'cancel-tap': return cancelTap(page, outside);
    case 'cancel-peer': return cancelTap(page, peer);
    case 'tap': return page.touchscreen.tap(...await center(outside));
    case 'tap-peer': return page.touchscreen.tap(...await center(peer));
    case 'mouse': return page.mouse.click(...await center(outside));
    case 'mouse-peer': return page.mouse.click(...await center(peer));
    case 'right': return outside.click({ button: 'right' });
    case 'right-peer': return peer.click({ button: 'right' });
    case 'inside': return page.mouse.click(...await center(page.locator('#outside-press-inside')));
    case 'range': {
      const thumb = page.locator('#outside-press-range .ant-slider-handle').first();
      return page.mouse.click(...await center(thumb));
    }
    case 'focus': return page.locator('#outside-press-trigger').focus();
    case 'blur': return outside.focus();
    case 'focus-inside': return page.locator('#outside-press-inside').focus();
    case 'focusable-outside': return page.locator('#outside-press-focusable').click();
    case 'cancel-thumb':
    case 'tap-thumb':
    case 'cancel-rail':
    case 'tap-rail': return touchRange(page, step);
    case 'mousedown':
    case 'contextmenu':
      return outside.evaluate((node, type) => {
        const event = new MouseEvent(type, { bubbles: true, cancelable: true });
        node.dispatchEvent(event);
      }, step);
  }
}

/** Fixes the motion and hover clocks while leaving native input dispatch in the browser. */
export async function pauseOutsidePressClock(page: Page) {
  const initial = new Date('2026-01-01T00:00:00Z');
  const paused = new Date('2026-01-01T00:00:01Z');
  await page.clock.install({ time: initial });
  await page.clock.pauseAt(paused);
}

/** Reads the controlled visibility, focus and callback journal after each gesture. */
export async function observeOutsidePress(page: Page, profile: OutsidePressProfile) {
  await page.locator('#outside-press-requests').waitFor({ state: 'attached' });
  await page.clock.runFor(300);
  if (profile.family === 'typography') {
    // Measuring ellipsis starts on entry and settles before the outside actions.
    const trigger = page.locator('#outside-press-trigger');
    await page.mouse.move(...await center(trigger));
    await page.clock.runFor(300);
    await page.mouse.move(0, 0);
    await page.clock.runFor(300);
  }

  const selector = '.outside-press-surface';
  const surface = page.locator(profile.shared ? selector + '[class*="-unique-controlled"]' : selector);
  await surface.waitFor();
  if (profile.ownedPeer) {
    const portaled = await page.locator('#outside-press-peer')
      .evaluate((node, selector) => !node.closest(selector), selector);
    if (!portaled) throw new Error('The child Tooltip must use a separate portal');
  }

  /** Reads visibility across a body portal and the native top layer. */
  function readFrame() {
    return page.evaluate(selector => {
      const panels = [...document.querySelectorAll(selector)];
      // React can park closed More content offscreen with its hidden class and no display rule.
      const visible = panels.some(panel => !panel.classList.contains('ant-tabs-dropdown-hidden')
        && panel.getClientRects().length
        && getComputedStyle(panel).visibility === 'visible');
      const active = document.activeElement;
      const journal = document.querySelector('#outside-press-requests');

      return {
        visible,
        focus: active?.getAttribute('aria-label') || active?.id || '',
        requests: JSON.parse(journal?.textContent ?? '[]') as boolean[]
      };
    }, selector);
  }

  const frames = [await readFrame()];
  for (const step of profile.steps) {
    await press(page, step);
    await page.clock.runFor(300);
    frames.push(await readFrame());
  }
  return frames;
}
