// Exercises dismissal and confirmation with the same controls in React and Svelte.
import type { ElementHandle, Locator, Page } from '@playwright/test';

type OverlayFamily = 'Tooltip' | 'Popover' | 'Popconfirm';
type DismissAction = 'escape' | 'trigger' | 'outside' | 'leave' | 'cancel' | 'confirm' | 'deferred';
type HostChange = 'same' | 'passive' | 'mount' | 'replace';

export interface OverlayDismissProfile {
  id: string;
  family: OverlayFamily;
  host: HostChange;
  action?: DismissAction;
  owner?: 'binding' | 'cancel' | 'cancel-button' | 'confirm';
  provider?: true;
  sync?: true;
  accept?: 'close' | 'unmount';
}

const families: readonly OverlayFamily[] = ['Tooltip', 'Popover', 'Popconfirm'];
const hostChanges: readonly HostChange[] = ['same', 'passive', 'mount', 'replace'];

export const overlayDismissProfiles: readonly OverlayDismissProfile[] = [
  ...families.flatMap(family => hostChanges.map(host => ({
    id: `${family.toLowerCase()}-escape-${host}`, family, host
  }))),
  { id: 'tooltip-escape-binding', family: 'Tooltip', host: 'mount', owner: 'binding', sync: true },
  { id: 'popover-trigger-sync', family: 'Popover', host: 'mount', action: 'trigger', sync: true },
  { id: 'tooltip-outside-provider', family: 'Tooltip', host: 'replace', action: 'outside', provider: true },
  { id: 'popover-hover-delay', family: 'Popover', host: 'mount', action: 'leave', provider: true },
  { id: 'popconfirm-cancel-visibility', family: 'Popconfirm', host: 'replace', action: 'cancel' },
  { id: 'popconfirm-cancel-callback', family: 'Popconfirm', host: 'replace', action: 'cancel', owner: 'cancel' },
  {
    id: 'popconfirm-cancel-button', family: 'Popconfirm', host: 'mount', action: 'cancel',
    owner: 'cancel-button', provider: true, sync: true
  },
  { id: 'popconfirm-confirm-callback', family: 'Popconfirm', host: 'mount', action: 'confirm', owner: 'confirm' },
  { id: 'popconfirm-pending-callback', family: 'Popconfirm', host: 'replace', action: 'deferred', owner: 'confirm' },
  { id: 'popconfirm-pending-visibility', family: 'Popconfirm', host: 'replace', action: 'deferred' },
  { id: 'popover-accepted-close', family: 'Popover', host: 'replace', accept: 'close' },
  { id: 'tooltip-owner-unmount', family: 'Tooltip', host: 'replace', accept: 'unmount', sync: true }
];

export const dismissSelector = '#overlay-dismiss-trigger';
export const dismissPanelSelector = '.overlay-dismiss-panel';

/** Lets the host commit and the positioner finish without starting another overlay action. */
export function settleDismissal(page: Page) {
  return page.evaluate(async () => {
    for (let frame = 0; frame < 8; ++frame) await new Promise(requestAnimationFrame);
  });
}

/** Invokes a button's click while keeping the independently selected focus target. */
function click(locator: Locator) {
  return locator.evaluate(element => {
    if (!(element instanceof HTMLElement)) throw new Error('Missing overlay control');
    element.click();
  });
}

/** Keeps the original panel and trigger handles for identity and draft comparisons. */
export async function prepareDismissal(page: Page) {
  const trigger = page.locator(dismissSelector);
  const panel = page.locator(`${dismissPanelSelector}:visible`);
  await panel.getByRole('textbox', { name: 'Overlay draft' }).fill('Edited overlay draft');
  await trigger.focus();
  await settleDismissal(page);

  return { panel: await panel.elementHandle(), trigger: await trigger.elementHandle() };
}

interface DismissElements {
  panel: ElementHandle;
  trigger: ElementHandle;
}

/** Switches the marker from outside the owner without asking the component to render. */
export function switchPassiveHost(page: Page) {
  return page.evaluate(() => {
    const previous = document.getElementById('overlay-dismiss-one');
    const next = document.getElementById('overlay-dismiss-two');
    if (!previous || !next) throw new Error('Missing overlay hosts');

    previous.removeAttribute('data-overlay-dismiss-target');
    next.setAttribute('data-overlay-dismiss-target', '');
  });
}

/** Exercises the selected trigger, dismiss gesture, or public Popconfirm action. */
export async function dismissOverlay(page: Page, action: DismissAction = 'escape') {
  const trigger = page.locator(dismissSelector);
  const panel = page.locator(`${dismissPanelSelector}:visible`);
  const outside = page.locator('#overlay-dismiss-outside');

  if (action === 'escape') await page.keyboard.press('Escape');
  else if (action === 'trigger') await trigger.click();
  else if (action === 'outside') await outside.click();
  else if (action === 'leave') {
    await trigger.hover();
    await outside.hover();
  }
  else {
    const name = action === 'cancel' ? 'Cancel' : 'Confirm';
    await click(panel.getByRole('button', { name, exact: true }));
  }
}

/** Resolves the same pending action without a pointer event outside the card. */
export function resolveDismissal(page: Page) {
  return click(page.locator('#overlay-dismiss-resolve'));
}

/** Reads placement, content, focus and public callback order from the rendered page. */
export function readDismissal(page: Page, elements: DismissElements) {
  return page.evaluate(({ selectors, elements }) => {
    const trigger = document.querySelector(selectors.trigger);
    const panels = [...document.querySelectorAll(selectors.panel)].filter(panel =>
      panel.getClientRects().length > 0 && getComputedStyle(panel).visibility === 'visible');
    const focused = document.activeElement;
    const eventLog = document.getElementById('overlay-dismiss-events');

    return {
      panels: panels.map(panel => ({
        host: panel.closest('[data-overlay-dismiss-host]')?.id ?? null,
        same: panel === elements.panel,
        draft: panel.querySelector<HTMLInputElement>('input')?.value ?? null
      })),
      trigger: trigger != null && trigger === elements.trigger,
      firstHost: Boolean(document.getElementById('overlay-dismiss-one')),
      focus: focused === trigger && focused !== null ? 'trigger'
        : focused?.id === 'overlay-dismiss-outside' ? 'outside'
          : focused && panels.some(panel => panel.contains(focused)) ? 'panel' : null,
      events: JSON.parse(eventLog?.textContent ?? '[]') as unknown[][]
    };
  }, { selectors: { trigger: dismissSelector, panel: dismissPanelSelector }, elements });
}

/** Releases the nodes retained for lifetime comparisons. */
export async function disposeDismissal(elements: DismissElements) {
  await elements.trigger.dispose();
  await elements.panel.dispose();
}
