// Drives visibility requests, content clicks and external host updates against both packages.
import type { ElementHandle, Locator, Page } from '@playwright/test';
import { settleDismissal } from '../popup/overlay-dismiss-host-driver.ts';

type DismissAction = 'escape' | 'trigger' | 'outside';
type HostStep =
  | DismissAction | 'hover' | 'leave' | 'focus' | 'blur'
  | 'menu' | 'menu-key' | 'content' | 'stop'
  | 'mark-first' | 'mark-second' | 'arm-first' | 'arm-second'
  | 'owner-open' | 'owner-close';

export interface DropdownVisibilityProfile {
  id: string;
  steps: readonly HostStep[];
  trigger?: 'hover' | 'focus';
  hostOwner?: 'visibility' | 'binding' | 'overlay' | 'content';
  replace?: true;
  provider?: true;
  sync?: true;
  forceRender?: true;
  initialOpen?: false;
  accept?: 'close' | 'unmount';
}

const dismissActions: readonly DismissAction[] = ['escape', 'trigger', 'outside'];

export const dropdownVisibilityProfiles: readonly DropdownVisibilityProfile[] = [
  ...dismissActions.map(action => ({
    id: action + '-initial-and-repeated',
    steps: ['mark-second', action, 'mark-first', action] as const
  })),
  {
    id: 'hover-reentry', trigger: 'hover', provider: true,
    steps: ['mark-second', 'hover', 'leave', 'mark-first', 'hover', 'leave']
  },
  {
    id: 'hidden-forced-focus', trigger: 'focus', forceRender: true, initialOpen: false,
    steps: ['mark-second', 'focus', 'blur', 'mark-first', 'focus']
  },
  {
    id: 'hidden-retained-focus-owner', trigger: 'focus', hostOwner: 'visibility', provider: true,
    steps: ['owner-close', 'arm-second', 'focus', 'blur', 'arm-first', 'focus', 'owner-open']
  },
  {
    id: 'trigger-owner-synchronous', hostOwner: 'visibility', sync: true,
    steps: ['arm-second', 'trigger', 'arm-first', 'trigger']
  },
  {
    id: 'escape-owner-replacement', hostOwner: 'visibility', replace: true,
    steps: ['arm-second', 'escape', 'arm-first', 'escape']
  },
  {
    id: 'outside-owner-replacement', hostOwner: 'visibility', provider: true, replace: true,
    steps: ['arm-second', 'outside', 'arm-first', 'outside']
  },
  {
    id: 'escape-binding', hostOwner: 'binding', sync: true,
    steps: ['arm-second', 'escape', 'arm-first', 'escape']
  },
  {
    id: 'popup-content-first-and-repeated',
    steps: ['mark-second', 'content', 'mark-first', 'content', 'mark-second', 'content']
  },
  {
    id: 'trigger-then-content',
    steps: ['trigger', 'mark-second', 'content']
  },
  {
    id: 'menu-then-content',
    steps: ['menu', 'mark-second', 'content']
  },
  {
    id: 'popup-overlay-callback', hostOwner: 'overlay', provider: true, sync: true,
    steps: ['arm-second', 'content', 'arm-first', 'content', 'arm-second', 'content']
  },
  {
    id: 'popup-child-callback', hostOwner: 'content', sync: true,
    steps: ['arm-second', 'content', 'arm-first', 'content', 'arm-second', 'content']
  },
  {
    id: 'menu-pointer-first-and-repeated',
    steps: ['mark-second', 'menu', 'mark-first', 'menu']
  },
  {
    id: 'menu-ages-visibility-request',
    steps: ['menu', 'mark-second', 'escape']
  },
  {
    id: 'keyboard-menu-then-trigger',
    steps: ['menu-key', 'mark-second', 'trigger']
  },
  {
    id: 'content-then-outside',
    steps: ['content', 'mark-second', 'outside']
  },
  {
    id: 'stop-then-trigger',
    steps: ['stop', 'mark-second', 'trigger']
  },
  {
    id: 'reject-after-owner-reopens',
    steps: ['trigger', 'owner-close', 'owner-open', 'mark-second', 'trigger']
  },
  {
    id: 'accept-visibility', hostOwner: 'visibility', accept: 'close', replace: true,
    steps: ['arm-second', 'trigger', 'owner-open']
  },
  {
    id: 'remove-dropdown-with-owner', hostOwner: 'visibility', accept: 'unmount', sync: true,
    steps: ['arm-second', 'trigger']
  }
];

export const dropdownHostIds = {
  fixture: 'dropdown-visibility-host-fixture',
  trigger: 'dropdown-visibility-trigger',
  first: 'dropdown-visibility-one',
  second: 'dropdown-visibility-two',
  outside: 'dropdown-visibility-outside',
  open: 'dropdown-visibility-open',
  close: 'dropdown-visibility-close',
  events: 'dropdown-visibility-events'
};

export const dropdownVisibilityPanel = '.dropdown-visibility-panel';
const hostMarker = 'data-dropdown-visibility-target';

interface DropdownHostElements {
  popup: ElementHandle;
  trigger: ElementHandle;
}

/** Sets a draft without focusing a trigger whose focus can make the first request. */
export async function prepareDropdownHost(page: Page, profile: DropdownVisibilityProfile) {
  const panel = page.locator(dropdownVisibilityPanel);
  const trigger = page.locator('#' + dropdownHostIds.trigger);
  await panel.getByRole('textbox', { name: 'Dropdown draft', includeHidden: true })
    .evaluate(node => {
      if (!(node instanceof HTMLInputElement)) throw new Error('Missing Dropdown draft');
      node.value = 'Edited Dropdown draft';
    });
  if (profile.trigger !== 'focus') await trigger.focus();
  await settleDismissal(page);

  return { popup: await panel.elementHandle(), trigger: await trigger.elementHandle() };
}

/** Updates the external DOM lookup before a component action without rendering its owner. */
function markDropdownHost(page: Page, second: boolean) {
  const { first, second: other } = dropdownHostIds;
  return page.evaluate(({ first, other, second, marker }) => {
    const firstHost = document.getElementById(first);
    const secondHost = document.getElementById(other);
    if (!firstHost || !secondHost) throw new Error('Missing Dropdown destinations');

    firstHost.toggleAttribute(marker, !second);
    secondHost.toggleAttribute(marker, second);
  }, { first, other, second, marker: hostMarker });
}

/** Directs the next owner callback to the requested host without changing any component prop. */
function armDropdownHost(page: Page, second: boolean) {
  return page.locator('#' + dropdownHostIds.fixture).evaluate((root, second) => {
    root.setAttribute('data-host-request', second ? 'second' : 'first');
  }, second);
}

/** Calls a button without introducing another pointer or focus action. */
function click(locator: Locator) {
  return locator.evaluate(element => {
    if (!(element instanceof HTMLElement)) throw new Error('Missing Dropdown control');
    element.click();
  });
}

/** Runs exactly one operation so re-entry and the following close can be compared separately. */
export async function useDropdownHost(page: Page, step: HostStep) {
  const trigger = page.locator('#' + dropdownHostIds.trigger);
  const outside = page.locator('#' + dropdownHostIds.outside);
  const panel = page.locator(dropdownVisibilityPanel);

  switch (step) {
    case 'escape':
      await page.keyboard.press('Escape');
      break;
    case 'trigger':
      await trigger.click();
      break;
    case 'outside':
      await outside.click();
      break;
    case 'hover':
      await trigger.hover();
      break;
    case 'leave':
      await outside.hover();
      break;
    case 'focus':
      await trigger.focus();
      break;
    case 'blur':
      await outside.focus();
      break;
    case 'menu':
      await click(panel.getByRole('menuitem', { name: 'Entry', exact: true }));
      break;
    case 'menu-key':
      await panel.getByRole('menuitem', { name: 'Entry', exact: true }).press('Enter');
      break;
    case 'content':
    case 'stop':
      await click(panel.getByRole('button', {
        name: step === 'stop' ? 'Stop popup click' : 'Popup content',
        exact: true
      }));
      break;
    case 'owner-open':
    case 'owner-close':
      await click(page.locator('#' + dropdownHostIds[step === 'owner-open' ? 'open' : 'close']));
      break;
    case 'mark-first':
    case 'mark-second':
      await markDropdownHost(page, step === 'mark-second');
      break;
    case 'arm-first':
    case 'arm-second':
      await armDropdownHost(page, step === 'arm-second');
      break;
  }

  await settleDismissal(page);
}

/** Records the real parent of each popup, including a mounted but closed or prepared popup. */
export function readDropdownHost(page: Page, elements: DropdownHostElements) {
  return page.evaluate(({ elements, ids, selector }) => {
    const trigger = document.getElementById(ids.trigger);
    const panel = document.querySelector(selector);
    const focused = document.activeElement;
    const output = document.getElementById(ids.events);
    const destination = panel?.closest('[data-dropdown-visibility-host]');

    return {
      host: destination?.id ?? null,
      resolvedHost: document.getElementById(ids.fixture)?.getAttribute('data-resolved-host') ?? null,
      visible: Boolean(panel?.getClientRects().length
        && getComputedStyle(panel).visibility === 'visible'),
      samePanel: panel != null && panel === elements.popup,
      draft: panel?.querySelector<HTMLInputElement>('input')?.value ?? null,
      originalTrigger: trigger != null && trigger === elements.trigger,
      firstHost: Boolean(document.getElementById(ids.first)),
      focus: focused !== null && focused === trigger ? 'trigger'
        : focused?.id === ids.outside ? 'outside' : focused && panel?.contains(focused) ? 'panel' : null,
      events: JSON.parse(output?.textContent ?? '[]') as unknown[][]
    };
  }, { elements, ids: dropdownHostIds, selector: dropdownVisibilityPanel });
}

/** Releases the initial DOM handles after the final frame. */
export async function disposeDropdownHost(elements: DropdownHostElements) {
  await elements.popup.dispose();
  await elements.trigger.dispose();
}
