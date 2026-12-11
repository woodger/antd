// Replays focus changes and captures the public callbacks from both TreeSelect implementations.
import type { Page } from '@playwright/test';
import { drainSelectSurface } from '../select-surface-driver.ts';

export interface TreeSelectTabCase {
  gesture?: 'Shift+Tab' | 'click' | 'blur';
  cancel?: 'input' | 'root' | 'window';
  popupFocus?: boolean;
  multiple?: boolean;
  checkable?: boolean;
  autoClear?: boolean;
  customInput?: boolean;
  queryOwner?: 'accept' | 'reject';
  query?: string;
  keepOpen?: boolean;
  reopen?: boolean;
}

export const tabFocusCases = {
  'tab': {},
  'shift-tab': { gesture: 'Shift+Tab' },
  'cancel-at-input': { cancel: 'input' },
  'cancel-at-root': { cancel: 'root' },
  'cancel-at-window': { cancel: 'window' },
  'focus-popup': { popupFocus: true },
  'multiple-tab': { multiple: true },
  'independent-of-selection-clear': { multiple: true, autoClear: false },
  'owner-accepts-query-reset': { multiple: true, queryOwner: 'accept' },
  'owner-retains-query': { multiple: true, queryOwner: 'reject', reopen: true },
  'owner-keeps-query-visible': { multiple: true, queryOwner: 'reject', autoClear: false },
  'owner-keeps-popup-open': { multiple: true, queryOwner: 'reject', keepOpen: true },
  'multiple-focus-popup': { multiple: true, popupFocus: true },
  'replacement-editor': { multiple: true, customInput: true },
  'cancel-at-replacement-editor': { multiple: true, customInput: true, cancel: 'input' },
  'click-outside': { multiple: true, gesture: 'click' },
  'blur-to-document': { multiple: true, gesture: 'blur' },
  'checkable-empty-results': { checkable: true, query: 'missing' }
} as const satisfies Record<string, TreeSelectTabCase>;

export type TreeSelectTabProfile = keyof typeof tabFocusCases;

export const tabFocusViewport = { width: 960, height: 640 };
export const tabFocusNodes = [{ value: 'alpha', title: 'Alpha' }, { value: 'beta', title: 'Beta' }];

/** Reads only visible rows and the focus carried through the current gesture. */
function readFocus(page: Page) {
  return page.locator('#tree-tab-editor').evaluate((editor: HTMLInputElement) => {
    const doc = editor.ownerDocument;
    const open = editor.getAttribute('aria-expanded');
    const rows = open === 'true' ? [...doc.querySelectorAll('[role="treeitem"]')] : [];
    const active = rows.find(node => node.matches('[class*="-treenode-active"]'));
    const output = doc.getElementById('tree-tab-events');
    if (!output?.textContent) {
      throw new Error('Missing the TreeSelect focus event log');
    }

    return {
      open,
      query: editor.value,
      focus: doc.activeElement?.id ?? '',
      rows: rows.map(node => node.textContent?.trim()),
      active: active?.textContent?.trim() ?? null,
      events: JSON.parse(output.textContent) as unknown[][]
    };
  });
}

/** Records the editor before navigation, then observes each completed focus and popup update. */
export async function observeTreeSelectTabFocus(page: Page, settings: TreeSelectTabCase) {
  if (settings.cancel === 'window') {
    await page.evaluate(() => {
      window.addEventListener('keydown', event => {
        if (event.key === 'Tab') event.preventDefault();
      });
    });
  }

  const editor = page.locator('#tree-tab-editor');
  await editor.focus();
  if (settings.queryOwner !== 'reject') await editor.fill(settings.query ?? 'beta');
  await drainSelectSurface(page);
  const { events, ...initial } = await readFocus(page);
  const frames = [{ stage: 'ready', ...initial, events: [] as unknown[][] }];

  /** Removes setup events while retaining callback order across all actions in the case. */
  async function record(stage: string) {
    await drainSelectSurface(page);
    const frame = await readFocus(page);
    frames.push({ stage, ...frame, events: frame.events.slice(events.length) });
  }

  if (settings.gesture === 'click') await page.locator('#tree-tab-before').click();
  else if (settings.gesture === 'blur') await editor.evaluate(node => node.blur());
  else await page.keyboard.press(settings.gesture ?? 'Tab');
  await record('navigate');

  if (settings.popupFocus) {
    await page.locator('#tree-tab-after').focus();
    await record('leave popup');
  }
  if (settings.reopen) {
    await editor.click();
    await record('reopen');
  }
  return frames;
}
