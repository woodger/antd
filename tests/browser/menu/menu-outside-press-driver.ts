// Replays native presses and hover transitions against both built Menu implementations.
import type { Locator, Page } from '@playwright/test';

const basic = [
  'cancel-outside', 'tap-outside', 'stopped', 'mousedown', 'contextmenu',
  'mouse-outside', 'right-outside'
] as const;
const peer = [
  'cancel-peer', 'mouse-peer', 'tap-peer', 'cancel-thumb', 'tap-thumb', 'mouse-thumb',
  'cancel-rail', 'tap-rail'
] as const;
const owned = [
  'cancel-peer', 'mouse-peer', 'tap-peer', 'owned-contextmenu', 'tap-outside'
] as const;
const nested = ['mouse-child', 'mouse-parent', 'cancel-outside', 'mouse-outside'] as const;
const travel = [
  'move-parent-title', 'move-child-title', 'move-child-leaf', 'move-parent-leaf',
  'move-outside-early', 'settle'
] as const;
type Step = typeof basic[number] | typeof peer[number] | typeof owned[number]
  | typeof nested[number] | typeof travel[number]
  | 'move-peer' | 'move-parent-title-early' | 'mousedown-early' | 'owner-open-other';

export interface MenuOutsideProfile {
  id: string;
  trigger: 'click' | 'hover';
  mode?: 'vertical' | 'horizontal';
  keys: string[];
  peer?: 'neighbors' | 'owned';
  accept?: true;
  uncontrolled?: true;
  defaultHost?: true;
  disabled?: true;
  dropdown?: true;
  hoverEvents?: true;
  steps: readonly Step[];
}

export const menuOutsideProfiles: readonly MenuOutsideProfile[] = [
  { id: 'click-basic', trigger: 'click', keys: ['parent'], steps: basic },
  { id: 'hover-basic', trigger: 'hover', keys: ['parent'], defaultHost: true, steps: basic },
  { id: 'click-peers', trigger: 'click', keys: ['parent'], peer: 'neighbors', steps: peer },
  { id: 'hover-peers', trigger: 'hover', keys: ['parent'], peer: 'neighbors', steps: peer },
  { id: 'click-nested', trigger: 'click', keys: ['parent', 'child'], steps: nested },
  { id: 'hover-nested', trigger: 'hover', keys: ['parent', 'child'], steps: nested },
  { id: 'nested-uncontrolled', trigger: 'click', keys: ['parent', 'child'], uncontrolled: true,
    steps: ['cancel-outside', 'mouse-outside', 'right-outside'] },
  { id: 'nested-accept', trigger: 'click', keys: ['parent', 'child'], accept: true,
    steps: ['cancel-outside', 'mouse-outside', 'right-outside'] },
  { id: 'siblings-accept', trigger: 'click', keys: ['parent', 'other'], accept: true,
    steps: ['cancel-outside', 'mouse-outside', 'right-outside'] },
  { id: 'siblings-reject', trigger: 'click', keys: ['parent', 'other'],
    steps: ['cancel-outside', 'mouse-outside', 'contextmenu'] },
  { id: 'mixed-accept', trigger: 'click', keys: ['parent', 'child', 'other'], accept: true,
    steps: ['mouse-outside'] },
  { id: 'mixed-reject', trigger: 'click', keys: ['other', 'child', 'parent'],
    steps: ['mouse-outside'] },
  { id: 'mixed-late-sibling', trigger: 'click', keys: ['parent', 'child'],
    steps: ['owner-open-other', 'mouse-outside'] },
  { id: 'click-disabled', trigger: 'click', keys: ['parent'], disabled: true,
    steps: ['tap-outside', 'mousedown', 'contextmenu'] },
  { id: 'click-owned', trigger: 'click', keys: ['parent'], peer: 'owned', steps: owned },
  { id: 'hover-owned', trigger: 'hover', keys: ['parent'], peer: 'owned', steps: owned },
  { id: 'hover-travel', trigger: 'hover', keys: ['parent', 'child'], steps: travel },
  { id: 'horizontal-travel', trigger: 'hover', mode: 'horizontal', keys: ['parent', 'child'],
    steps: travel },
  { id: 'hover-owned-travel', trigger: 'hover', keys: ['parent'], peer: 'owned', accept: true,
    steps: ['move-parent-leaf', 'move-peer', 'move-outside-early', 'settle'] },
  { id: 'hover-pending', trigger: 'hover', keys: ['parent'], accept: true,
    steps: ['move-parent-title-early', 'mousedown-early', 'settle'] },
  { id: 'hover-direct-exit', trigger: 'hover', keys: ['parent', 'child'], hoverEvents: true,
    steps: ['move-child-leaf', 'move-outside-early', 'settle'] },
  { id: 'hover-owned-events', trigger: 'hover', keys: ['parent'], peer: 'owned', hoverEvents: true,
    steps: ['move-parent-leaf', 'move-peer', 'move-outside-early', 'settle'] },
  { id: 'dropdown-nested', trigger: 'click', keys: ['parent', 'child'], dropdown: true,
    steps: ['cancel-outside', 'mouse-child', 'mouse-outside', 'right-outside'] },
  { id: 'dropdown-accept', trigger: 'click', keys: ['parent', 'child'], dropdown: true,
    accept: true, steps: ['mouse-outside', 'right-outside'] }
];

/** Confirms that an actual hit reaches the intended target, including native range controls. */
async function point(locator: Locator, horizontal = 0.5) {
  const box = await locator.boundingBox();
  if (!box) throw new Error('Missing Menu press target for ' + locator);

  const x = box.x + box.width * horizontal;
  const y = box.y + box.height / 2;
  const hit = await locator.evaluate((node, { x, y }) => {
    const target = node.ownerDocument.elementFromPoint(x, y);
    const range = node.closest('#menu-press-range');
    return (range ?? node).contains(target);
  }, { x, y });
  if (!hit) throw new Error('Obscured Menu press target for ' + locator);
  return [x, y] as const;
}

/** Cancels compatibility mouse events for one real touch. */
async function cancelTouch(page: Page, [x, y]: readonly [number, number]) {
  await page.evaluate(({ x, y }) => {
    const node = document.elementFromPoint(x, y);
    if (!node) throw new Error('Missing canceled Menu touch target');
    node.addEventListener('touchstart', event => event.preventDefault(), {
      capture: true, passive: false, once: true
    });
  }, { x, y });
  await page.touchscreen.tap(x, y);
}

/** Replays each gesture separately from advancing the clock. */
async function act(page: Page, step: Step) {
  const target = page.locator('#menu-press-outside');
  const peer = page.locator('#menu-press-peer');
  const rail = page.locator('#menu-press-range .ant-slider-rail');
  const thumb = page.locator('#menu-press-range .ant-slider-handle').first();
  const parent = page.getByRole('menuitem', { name: 'Parent', exact: true });
  const child = page.getByRole('menuitem', { name: 'Child', exact: true });
  const parentLeaf = page.getByRole('menuitem', { name: 'Parent command', exact: true });
  const childLeaf = page.getByRole('menuitem', { name: 'Child command', exact: true });

  switch (step) {
    case 'cancel-outside': return cancelTouch(page, await point(target));
    case 'tap-outside': return page.touchscreen.tap(...await point(target));
    case 'mouse-outside': return page.mouse.click(...await point(target));
    case 'right-outside': return page.mouse.click(...await point(target), { button: 'right' });
    case 'cancel-peer': return cancelTouch(page, await point(peer));
    case 'mouse-peer': return page.mouse.click(...await point(peer));
    case 'tap-peer': return page.touchscreen.tap(...await point(peer));
    case 'cancel-thumb': return cancelTouch(page, await point(thumb));
    case 'tap-thumb': return page.touchscreen.tap(...await point(thumb));
    case 'mouse-thumb': return page.mouse.click(...await point(thumb));
    case 'cancel-rail': return cancelTouch(page, await point(rail, 0.10));
    case 'tap-rail': return page.touchscreen.tap(...await point(rail, 0.90));
    case 'mouse-child': return page.mouse.click(...await point(childLeaf));
    case 'mouse-parent': return page.mouse.click(...await point(parentLeaf));
    case 'move-parent-title':
    case 'move-parent-title-early':
      return page.mouse.move(...await point(parent));
    case 'move-child-title': return page.mouse.move(...await point(child));
    case 'move-child-leaf': return page.mouse.move(...await point(childLeaf));
    case 'move-parent-leaf': return page.mouse.move(...await point(parentLeaf));
    case 'move-peer': return page.mouse.move(...await point(peer));
    case 'move-outside-early': return page.mouse.move(...await point(target));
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
    case 'owner-open-other':
      return page.locator('#menu-press-owner').dispatchEvent('click');
    case 'settle':
      return;
  }
}

/** Reads all visible branches, the active element, and public callbacks in delivery order. */
async function readFrame(page: Page, dropdown: boolean) {
  return page.evaluate(dropdown => {
    const visible = ['parent', 'child', 'other'].filter(key => {
      const popup = document.querySelector('.menu-press-panel-' + key);
      return popup?.checkVisibility({ visibilityProperty: true });
    });
    const active = document.activeElement;
    const focus = active?.getAttribute('role') === 'menuitem' ? active.textContent?.trim() ?? ''
      : active?.id || active?.getAttribute('aria-label') || '';
    const journal = document.getElementById('menu-press-journal');
    if (!journal) throw new Error('Missing Menu event journal');

    const owner = dropdown ? document.querySelector('.menu-press-dropdown-panel') : undefined;
    return {
      visible,
      focus,
      events: JSON.parse(journal.textContent ?? '[]') as unknown[][],
      ...(dropdown ? { dropdownVisible: owner?.checkVisibility({ visibilityProperty: true }) ?? false }
        : {})
    };
  }, dropdown);
}

/** Runs the same physical gestures and timing checks against either public package. */
export async function observeMenuOutsidePress(page: Page, profile: MenuOutsideProfile) {
  await page.locator('#menu-press-stage').waitFor();
  await page.clock.runFor(200);
  if (profile.peer === 'owned') {
    const portaled = await page.locator('#menu-press-peer').evaluate(node =>
      !node.closest('.menu-press-panel-parent'));
    if (!portaled) throw new Error('The child Popover must be separately mounted');
  }

  const dropdown = profile.dropdown === true;
  const frames = [await readFrame(page, dropdown)];
  for (const step of profile.steps) {
    await act(page, step);
    await page.clock.runFor(step.endsWith('-early') ? 30 : 185);
    frames.push(await readFrame(page, dropdown));
  }
  return frames;
}
