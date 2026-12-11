// Drives equivalent direct and portaled clicks in Ant Design React and the native package.
import type { Page } from '@playwright/test';

export const ownedPopupClickProfiles = [
  'tooltip', 'popover', 'popconfirm', 'tabs', 'tabs-chain', 'shared-popconfirm'
] as const;

export type OwnedPopupClickProfile = typeof ownedPopupClickProfiles[number];
type Surface = 'owner' | 'inner' | 'select' | 'unknown';
export type OwnedPopupClickEvent =
  | ['content', action: string]
  | ['popup', listener: string, current: Surface, physical: Surface, contains: boolean,
    prevented: boolean, connected: boolean, trusted: boolean]
  | ['receiver', listener: string];

/** Reads the actual bubble surface and the popup that contains the click target. */
export function readOwnedPopupClick(
  listener: string,
  event: MouseEvent,
  currentTarget: EventTarget | null
): OwnedPopupClickEvent {
  const current = currentTarget instanceof HTMLElement ? currentTarget : undefined;
  const target = event.target instanceof Element ? event.target : undefined;
  const selector = '.owned-click-owner,.owned-click-inner,.ant-select-dropdown';
  const physical = event.composedPath().find((node): node is Element =>
    node instanceof Element && node.matches(selector)
  );

  /** Identifies the surfaces shared by both fixtures. */
  function identify(surface: Element | undefined | null): Surface {
    if (surface?.classList.contains('owned-click-inner')) return 'inner';
    if (surface?.classList.contains('owned-click-owner')) return 'owner';
    if (surface?.classList.contains('ant-select-dropdown')) return 'select';
    return 'unknown';
  }

  return ['popup', listener, identify(current), identify(physical),
    Boolean(target && current?.contains(target)), event.defaultPrevented,
    Boolean(current?.isConnected), event.isTrusted];
}

/** Captures the complete log after a direct click, cancellation, replacement, and removal. */
export async function observeOwnedPopupClicks(page: Page, profile: OwnedPopupClickProfile) {
  const log = page.locator('#owned-click-events');
  const frames: Array<{ action: string; events: OwnedPopupClickEvent[] }> = [];
  const actions = ['direct', 'portaled', 'prevent', 'stop', 'replace', 'direct',
    'replace-direct', 'portaled'];
  if (profile === 'tabs-chain') actions.push('stop-at-inner');
  if (profile !== 'shared-popconfirm') actions.push('remove');

  await log.waitFor({ state: 'attached' });
  let observed = 0;
  for (const action of actions) {
    await page.getByRole('button', { name: action, exact: true }).click();
    const events: OwnedPopupClickEvent[] = JSON.parse(await log.innerText());
    frames.push({ action, events: events.slice(observed) });
    observed = events.length;
  }

  return frames;
}
