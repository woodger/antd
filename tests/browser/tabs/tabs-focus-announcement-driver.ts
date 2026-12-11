// Exercises actual focus and reads the live region without using its text as a tab locator.
import type { Page } from '@playwright/test';

type Action = 'before' | 'after' | 'blur' | 'click-first' | 'click-last'
  | 'Tab' | 'ArrowRight' | 'ArrowLeft' | 'ArrowDown' | 'Home' | 'End'
  | 'Enter' | 'Space' | 'Delete' | 'Backspace';

export interface TabsFocusProfile {
  id: string;
  actions: readonly Action[];
  disabled?: true;
  direction?: 'rtl';
  placement?: 'start';
  edit?: 'accept' | 'refuse';
}

export const tabsFocusProfiles: readonly TabsFocusProfile[] = [
  { id: 'keyboard', actions: ['before', 'Tab', 'ArrowRight', 'End', 'Home', 'ArrowRight',
    'Enter', 'Space', 'after'] },
  { id: 'disabled', disabled: true, actions: ['before', 'Tab', 'ArrowRight', 'End', 'Home'] },
  { id: 'pointer', actions: ['click-first', 'Home', 'ArrowRight', 'click-last', 'before', 'Tab'] },
  { id: 'blur', actions: ['before', 'Tab', 'ArrowRight', 'blur', 'before', 'Tab'] },
  { id: 'editable-accept', edit: 'accept', actions: ['before', 'Tab', 'End', 'Delete'] },
  { id: 'editable-refuse', edit: 'refuse', actions: ['before', 'Tab', 'End', 'Backspace'] },
  { id: 'rtl', direction: 'rtl', actions: ['before', 'Tab', 'ArrowLeft', 'ArrowRight'] },
  { id: 'vertical', placement: 'start', actions: ['before', 'Tab', 'ArrowDown', 'End'] }
];

/** Reads public state after layout effects and callback updates settle. */
function readFrame(page: Page) {
  return page.evaluate(async () => {
    for (let frame = 0; frame < 6; frame++) await new Promise(requestAnimationFrame);

    const root = document.getElementById('focus-study');
    const journal = document.getElementById('focus-study-events');
    if (!root || !journal) throw new Error('Missing Tabs focus fixture');

    const tabs = [...root.querySelectorAll<HTMLElement>('[role="tab"]')];
    const enabled = tabs.filter(tab => !tab.hasAttribute('disabled')
      && tab.getAttribute('aria-disabled') !== 'true');
    const focused = document.activeElement;
    const selection = tabs.find(tab => tab.getAttribute('aria-selected') === 'true');
    const tabStop = tabs.find(tab => tab.tabIndex === 0);
    const region = root.querySelector('[aria-live="polite"]');

    /** Reads the item key across native and source DOM ID conventions. */
    function keyOf(tab: Element) {
      return tab.getAttribute('data-tabs-key') ?? tab.id.replace(/^focus-study-tab-/, '');
    }

    return {
      focus: focused?.matches('[role="tab"]') ? keyOf(focused)
        : focused?.id.replace(/^focus-study-/, '') || 'body',
      selected: selection ? keyOf(selection) : null,
      enabled: enabled.map(keyOf),
      tabStop: tabStop ? keyOf(tabStop) : null,
      announcement: region?.textContent?.trim() ?? '',
      regionInsideTab: Boolean(region?.closest('[role="tab"]')),
      events: JSON.parse(journal.textContent ?? '[]') as string[][]
    };
  });
}

/** Drives real browser keys and focus transfer, including a blur with no related target. */
export async function observeTabsFocus(page: Page, profile: TabsFocusProfile) {
  await page.locator('#focus-study').getByRole('tab').first().waitFor();
  const frames = [{ action: 'initial', ...await readFrame(page) }];
  for (const action of profile.actions) {
    switch (action) {
      case 'before':
      case 'after':
        await page.locator(`#focus-study-${action}`).focus();
        break;
      case 'blur':
        await page.evaluate(() => {
          if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
        });
        break;
      case 'click-first':
      case 'click-last':
        await page.getByRole('tab', { name: action === 'click-first' ? /Section 0$/ : /Section 4$/ })
          .click();
        break;
      default:
        await page.keyboard.press(action);
    }
    frames.push({ action, ...await readFrame(page) });
  }
  return frames;
}
