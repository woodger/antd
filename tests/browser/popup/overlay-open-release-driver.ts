import type { TooltipProps } from '@woodger/antd';
import type { Page } from '@playwright/test';

export const overlayReleaseOwners = ['tooltip', 'popover', 'popconfirm', 'table'] as const;
export type OverlayReleaseOwner = (typeof overlayReleaseOwners)[number];
export const overlayReleaseProfiles = ['default-open', 'rejected-open', 'pending-hover'] as const;
export type OverlayReleaseProfile = (typeof overlayReleaseProfiles)[number];
export type OverlayReleaseEvent = [kind: 'request' | 'complete', open: boolean]
  | [kind: 'sort', order: string | null];

/** Applies the same input ownership changes to both framework fixtures. */
export function overlayReleaseOptions(profile: OverlayReleaseProfile, changed: boolean): Pick<
  TooltipProps, 'open' | 'defaultOpen' | 'trigger' | 'mouseEnterDelay'
> {
  switch (profile) {
    case 'default-open':
      return { trigger: 'click', defaultOpen: true, open: changed ? undefined : true };
    case 'rejected-open':
      return { trigger: 'click', open: changed ? false : undefined };
    case 'pending-hover':
      return { trigger: 'hover', mouseEnterDelay: 0.18, defaultOpen: true, open: changed ? undefined : false };
  }
}

/** Records visibility, content retention, and callback order during a handoff to local state. */
export async function observeOverlayRelease(
  page: Page,
  owner: OverlayReleaseOwner,
  profile: OverlayReleaseProfile
) {
  const trigger = owner === 'table' ? page.locator('#release-table .ant-table-column-sorters')
    : page.locator('#release-trigger');
  const changeControl = page.locator('#release-control');
  const draft = page.locator('#release-draft');
  const start = new Date('2026-01-01T00:00:00Z');
  await page.clock.install({ time: start });
  const paused = new Date(start.valueOf() + 1000);
  await page.clock.pauseAt(paused);
  await trigger.waitFor();

  /** Captures the native popup and its editable content after the current action. */
  async function snapshot() {
    return page.evaluate(() => {
      const popup = document.querySelector('.release-audit');
      const field = popup?.querySelector<HTMLInputElement>('#release-draft');
      const output = document.getElementById('release-events');
      return {
        visible: Boolean(popup?.getClientRects().length),
        draft: field?.value ?? null,
        events: JSON.parse(output?.textContent ?? '[]') as OverlayReleaseEvent[]
      };
    });
  }

  const frames: Record<string, Awaited<ReturnType<typeof snapshot>>> = {};
  let readEvents = 0;

  /** Saves only the events emitted since the previous action. */
  async function record(name: string, duration = 250) {
    await page.clock.runFor(duration);
    const frame = await snapshot();
    frames[name] = { ...frame, events: frame.events.slice(readEvents) };
    readEvents = frame.events.length;
  }

  await record('initial');
  if (profile === 'pending-hover') {
    await trigger.hover();
    await changeControl.dispatchEvent('click');
    await record('released-before-delay', 60);
    await record('after-delay');
    return frames;
  }

  const rejectRequest = profile === 'rejected-open';
  if (rejectRequest) {
    await trigger.dispatchEvent('click');
    await record('opened');
  }
  await draft.fill('Edited popup draft');

  if (rejectRequest) {
    await changeControl.dispatchEvent('click');
    await record('owner-closed');
    await trigger.dispatchEvent('click');
    await record('rejected');
  }

  await changeControl.dispatchEvent('click');
  await record('released');
  await trigger.dispatchEvent('click');
  await record('reopened');
  return frames;
}
