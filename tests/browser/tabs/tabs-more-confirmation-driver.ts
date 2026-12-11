// Compares keyboard confirmation on the More button with activation inside the popup.
import type { Page } from '@playwright/test';

export interface TabsMoreConfirmationProfile {
  id: string;
  trigger?: 'click';
  key?: 'Enter' | 'Space';
  content?: 'wrap' | 'replace';
  input?: 'option-click' | 'option-key';
  accept?: true;
  ownerClick?: true;
  cancel?: true;
}

export const tabsMoreConfirmationProfiles: readonly TabsMoreConfirmationProfile[] = [
  { id: 'hover-enter', key: 'Enter', content: 'wrap' },
  { id: 'hover-space', key: 'Space' },
  { id: 'click-enter', trigger: 'click', key: 'Enter' },
  { id: 'click-space', trigger: 'click', key: 'Space', content: 'wrap' },
  { id: 'accept', content: 'wrap', accept: true },
  { id: 'owner-click', content: 'wrap', ownerClick: true },
  { id: 'without-list', content: 'replace' },
  { id: 'cancel', trigger: 'click', content: 'wrap', cancel: true },
  { id: 'option-pointer', trigger: 'click', content: 'wrap', input: 'option-click' },
  { id: 'option-keyboard', trigger: 'click', content: 'wrap', input: 'option-key' }
];

/** Reads the focused control, the active tab, and the ordered public callbacks. */
function readFrame(page: Page) {
  return page.evaluate(async () => {
    for (let frame = 0; frame < 8; frame++) await new Promise(requestAnimationFrame);

    const root = document.querySelector('#more-confirmation-tabs');
    const more = root?.querySelector('.ant-tabs-nav-more');
    const tab = root?.querySelector('[role="tab"][aria-selected="true"]');
    const panel = Array.from(document.querySelectorAll('.ant-tabs-dropdown'))
      .find(node => node.checkVisibility({ visibilityProperty: true }));
    const list = panel?.querySelector('[role="listbox"]');
    const descendant = list?.getAttribute('aria-activedescendant');
    const highlight = descendant ? document.getElementById(descendant) : null;
    const focused = document.activeElement;
    const journal = document.getElementById('more-confirmation-events');
    if (!root || !more || !journal) throw new Error('Missing Tabs More confirmation fixture');

    return {
      visible: Boolean(panel),
      hasList: Boolean(list),
      expanded: more.getAttribute('aria-expanded') === 'true',
      focus: focused === more ? 'more' : focused?.getAttribute('role') ?? '',
      tab: tab?.textContent?.trim() ?? null,
      highlight: highlight?.textContent?.trim() ?? null,
      events: JSON.parse(journal.textContent ?? '[]') as unknown[][]
    };
  });
}

/** Starts a More session without a pointer hover and confirms through the specified control. */
export async function observeTabsMoreConfirmation(page: Page, profile: TabsMoreConfirmationProfile) {
  const more = page.locator('#more-confirmation-tabs .ant-tabs-nav-more');
  await more.waitFor();
  await more.focus();
  await page.keyboard.press('ArrowDown');

  const panel = page.locator('.ant-tabs-dropdown:visible');
  await panel.waitFor();
  const opened = await readFrame(page);
  if (profile.input) {
    const option = panel.getByRole('option').first();
    if (profile.input === 'option-key') {
      await option.focus();
      await page.keyboard.press(profile.key ?? 'Enter');
    }
    else {
      await option.click();
    }
    return { opened, confirmed: await readFrame(page) };
  }

  await page.keyboard.press('ArrowDown');
  const highlighted = await readFrame(page);
  await page.keyboard.press(profile.key ?? 'Enter');

  return { opened, highlighted, confirmed: await readFrame(page) };
}
