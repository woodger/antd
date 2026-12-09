import type { Page } from '@playwright/test';

export const popupTriggerEventProfiles = [
  'tooltip', 'popover', 'popconfirm', 'dropdown', 'nested', 'typography',
  'replace', 'remove', 'anchor-replace', 'context-replace'
] as const;
export type PopupTriggerEventProfile = typeof popupTriggerEventProfiles[number];
export type PopupTriggerEventsFixtureProfile = PopupTriggerEventProfile | 'table-header' | 'table-icon';
export type TriggerEventName = 'enter' | 'leave' | 'down' | 'focus' | 'blur' | 'click'
  | 'context' | 'touch';
export type TriggerEventRecord =
  | [owner: string, event: 'request', open: boolean]
  | [owner: string, event: 'panel']
  | [owner: string, event: TriggerEventName, target: string, currentTarget: string,
      prevented: boolean, connected: boolean, native: boolean];

/** Reads each operation separately so matching totals cannot hide ordering differences. */
export async function observePopupTriggerEvents(page: Page, profile: PopupTriggerEventProfile) {
  const button = page.locator('#trigger-events-button');
  const primary = page.locator('#trigger-events-primary');
  const secondary = page.locator('#trigger-events-secondary');
  const outside = page.locator('#trigger-events-outside');
  const output = page.locator('#trigger-events-output');
  const observations: Record<string, TriggerEventRecord[]> = {};
  let previousLength = 0;

  await button.waitFor({ state: 'visible' });

  /** Waits for the event journal to paint in either framework. */
  async function step(name: string, action: () => Promise<void>) {
    await action();
    const records: TriggerEventRecord[] = await output.evaluate(async node => {
      const frame = new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
      await frame;
      return JSON.parse(node.textContent ?? '[]');
    });
    observations[name] = records.slice(previousLength);
    previousLength = records.length;
  }

  /** Sends a context menu with the native event class and no system menu. */
  function contextMenu() {
    return primary.evaluate(node => {
      const event = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
      node.dispatchEvent(event);
    });
  }

  if (profile === 'replace' || profile === 'anchor-replace' || profile === 'context-replace') {
    const action = profile === 'context-replace' ? contextMenu : () => primary.dispatchEvent('click');
    await step('replace', action);
    await step('next', action);
  }
  else if (profile === 'remove') {
    await step('focus', () => button.focus());
    await step('remove', () => primary.dispatchEvent('click'));
    await button.waitFor({ state: 'detached' });
    await step('outside', () => outside.dispatchEvent('click'));
  }
  else {
    await step('enter', () => primary.hover());
    await step('inside', () => secondary.hover());
    await step('leave', () => outside.hover());
    await step('focus', () => button.focus());
    await step('blur', () => outside.focus());
    await step('down', () => primary.dispatchEvent('mousedown'));
    await step('click', () => primary.dispatchEvent('click'));
    await step('context', contextMenu);
    await step('touch', () => primary.dispatchEvent('touchstart'));
    if (profile !== 'typography') await step('cancel', () => secondary.dispatchEvent('click'));
    if (profile === 'nested') {
      await page.locator('#trigger-events-open').dispatchEvent('click');
      const panel = page.locator('#trigger-events-panel');
      await panel.waitFor({ state: 'visible' });
      await step('panel', () => panel.dispatchEvent('click'));
      const mask = page.locator('.ant-dropdown-mask');
      await mask.waitFor({ state: 'attached' });
      await step('mask', () => mask.dispatchEvent('click'));
    }
  }

  return observations;
}
