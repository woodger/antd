// Drives the same native clicks in the published React build and the Svelte package.
import type { Page } from '@playwright/test';

export const overlayClickProfiles = [
  'local', 'command', 'command-removed', 'portaled-select', 'nested-portals', 'nested-stop',
  'portaled-popover', 'portaled-tooltip'
] as const;

export type OverlayClickProfile = typeof overlayClickProfiles[number];
export type OverlayClickEvent =
  | ['content' | 'command' | 'popup' | 'native-host', action: string]
  | ['select', value: string | number | undefined]
  | ['request', open: boolean, source: 'menu' | 'trigger']
  | ['visible', open: boolean]
  | ['overlay', listener: string, surface: string, containsTarget: boolean,
    prevented: boolean, connected: boolean, trusted: boolean];

/** Reads the native boundary and cancellation while the callback is running. */
export function readOverlayClick(
  listener: string,
  event: MouseEvent,
  boundary: EventTarget | null
): OverlayClickEvent {
  const surface = boundary instanceof HTMLElement ? boundary : undefined;
  const boundaries = [
    { name: 'outer', selector: '.overlay-click-outer' },
    { name: 'inner', selector: '.overlay-click-inner' },
    { name: 'select', selector: '.ant-select-dropdown' },
    { name: 'popover', selector: '.overlay-click-popover' },
    { name: 'tooltip', selector: '.overlay-click-tooltip' }
  ];
  const boundaryMatch = boundaries.find(({ selector }) => surface?.matches(selector));
  const name = boundaryMatch?.name ?? 'other';
  const containsTarget = event.target instanceof Node && Boolean(surface?.contains(event.target));
  return ['overlay', listener, name, containsTarget, event.defaultPrevented,
    Boolean(surface?.isConnected), event.isTrusted];
}

/** Records popup visibility and callback order after each action. */
export async function observeOverlayClicks(page: Page, profile: OverlayClickProfile) {
  const output = page.locator('#overlay-click-events');
  const shell = page.locator('.overlay-click-outer');
  const frames: Array<{ action: string; visible: boolean; events: OverlayClickEvent[] }> = [];

  /** Waits for the requested completion independently of clicking the menu item. */
  async function waitForVisibility(open: boolean) {
    await page.waitForFunction(expected => {
      const log: OverlayClickEvent[] = JSON.parse(
        document.getElementById('overlay-click-events')?.textContent ?? '[]'
      );
      return log.some(([kind, state]) => kind === 'visible' && state === expected);
    }, open);
  }

  /** Captures the log after the action and any queued owner update. */
  async function record(action: string) {
    const visible = await shell.isVisible();
    const events: OverlayClickEvent[] = JSON.parse(await output.innerText());
    frames.push({ action, visible, events });
  }

  await shell.waitFor({ state: 'visible' });
  if (profile.startsWith('command')) await waitForVisibility(true);
  await record('initial');

  if (profile === 'local') {
    await page.getByRole('button', { name: 'Outer', exact: true }).click();
    await record('trigger');
    await page.getByRole('button', { name: 'passive', exact: true }).press('Enter');
    await record('keyboard');

    for (const action of ['passive', 'prevent', 'stop', 'replace', 'passive', 'remove']) {
      await page.getByRole('button', { name: action, exact: true }).click();
      await record(action);
    }
  }
  else if (profile.startsWith('command')) {
    await page.getByRole('menuitem', { name: 'Run command' }).click();
    if (profile === 'command') await waitForVisibility(false);
    await shell.waitFor({ state: 'hidden' });
    await record('command');
  }
  else if (profile === 'portaled-popover' || profile === 'portaled-tooltip') {
    for (const action of ['Continue', 'Stop at popup']) {
      await page.getByRole('button', { name: action, exact: true }).click();
      await record(action);
    }
  }
  else {
    await page.getByRole('option', { name: 'Choose Alpha' }).click();
    await record('choose-option');
  }

  return frames;
}
