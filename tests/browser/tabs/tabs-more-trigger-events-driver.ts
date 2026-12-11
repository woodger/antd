import type { Page } from '@playwright/test';

export const tabsMoreTriggerEventProfiles = ['events', 'replace', 'remove'] as const;
export type TabsMoreTriggerEventProfile = typeof tabsMoreTriggerEventProfiles[number];
export type TabsMoreTriggerEvent = 'enter' | 'leave' | 'down' | 'click' | 'context' | 'touch'
  | 'focus' | 'blur';
export type TabsMoreTriggerRecord =
  | { event: 'request'; open: boolean; }
  | { event: 'overlay'; }
  | {
    event: TabsMoreTriggerEvent;
    listener: 'first' | 'next';
    button: boolean;
    connected: boolean;
    target: string;
    prevented: boolean;
    native: boolean;
  };

/** Reads the journal after each action so the comparison includes delivery boundaries. */
export async function observeTabsMoreTriggerEvents(page: Page, profile: TabsMoreTriggerEventProfile) {
  const more = page.locator('.ant-tabs-nav-more');
  const primary = page.locator('#more-events-primary');
  const secondary = page.locator('#more-events-secondary');
  const outside = page.locator('#more-events-outside');
  const output = page.locator('#more-events-output');
  const observations: Record<string, TabsMoreTriggerRecord[]> = {};
  let previousLength = 0;

  await more.waitFor({ state: 'visible' });

  /** Waits for both frameworks to paint updates to their journals. */
  async function step(name: string, action: () => Promise<void>) {
    await action();
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => resolve(null))));
    const recent: TabsMoreTriggerRecord[] = JSON.parse(await output.textContent() ?? '[]');
    observations[name] = recent.slice(previousLength);
    previousLength = recent.length;
  }

  if (profile === 'events') {
    await step('enter', () => primary.hover());
    await step('within-button', () => secondary.hover());
    await step('leave', () => outside.hover());
    await step('focus', () => more.focus());
    await step('blur', () => outside.focus());
    await step('focus-again', () => more.focus());
    await step('blur-to-document', () => more.blur());
    await step('mouse-down', () => primary.dispatchEvent('mousedown'));
    await step('click', () => primary.dispatchEvent('click'));
    await step('context-menu', () => primary.evaluate(node => {
      const event = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
      node.dispatchEvent(event);
    }));
    await step('touch-start', () => primary.dispatchEvent('touchstart'));
    const panel = page.locator('#more-events-panel');
    await page.locator('#more-events-open').dispatchEvent('click');
    await panel.waitFor({ state: 'visible' });
    await step('popup-click', () => panel.dispatchEvent('click'));
    await step('focus-open', () => more.focus());
    await step('blur-open', () => outside.focus());
  }
  else if (profile === 'replace') {
    await step('replace', () => primary.dispatchEvent('click'));
    await step('next-click', () => primary.dispatchEvent('click'));
  }
  else {
    await step('focus', () => more.focus());
    await step('remove', () => primary.dispatchEvent('click'));
    await more.waitFor({ state: 'detached' });
    await step('outside-click', () => outside.dispatchEvent('click'));
  }

  return observations;
}
