import type { Page } from '@playwright/test';
import type { TooltipProps } from '@woodger/antd';

export const lifecycleProfiles = [
  'expanded-closed', 'expanded-open', 'ellipsis-off', 'title-off', 'fits', 'collapsible',
  'pending-focus', 'controlled-open', 'release-default', 'release-rejected-request',
  'release-pending-focus'
] as const;

export type LifecycleProfile = (typeof lifecycleProfiles)[number];
export type LifecycleEvent = [boolean] | ['settled', boolean];

export const lifecycleText = 'The configuration remains available when the description is expanded.';

/** Selects the owner's expansion mode independently of tooltip visibility. */
export function lifecycleExpansion(profile: LifecycleProfile): true | 'collapsible' | undefined {
  if (profile === 'collapsible') return 'collapsible';
  if (profile.startsWith('expanded') || profile === 'pending-focus' || profile === 'controlled-open') {
    return true;
  }
  return undefined;
}

/** Supplies identical visibility inputs to the React and Svelte fixtures. */
export function lifecycleTooltipVisibility(profile: LifecycleProfile, changed: boolean): Pick<
  TooltipProps, 'open' | 'defaultOpen' | 'trigger' | 'focusDelay'
> {
  switch (profile) {
    case 'release-default':
      return { trigger: 'click', defaultOpen: true, open: changed ? undefined : true };
    case 'release-rejected-request':
      return { trigger: 'click', open: changed ? false : undefined };
    case 'release-pending-focus':
      return { trigger: 'focus', focusDelay: 0.18, defaultOpen: true, open: changed ? undefined : false };
    case 'pending-focus':
      return { trigger: 'focus', focusDelay: 0.18, open: undefined };
    default:
      return { trigger: 'click', open: profile === 'controlled-open' ? true : undefined };
  }
}

/** Measures real popup visibility, retained authored content, and the latest callback values. */
async function snapshot(page: Page, duration: number) {
  await page.clock.runFor(duration);
  return page.evaluate(() => {
    const popup = document.querySelector('[role="tooltip"]');
    const draft = popup?.querySelector<HTMLInputElement>('#tooltip-draft');
    const output = document.getElementById('tooltip-lifecycle-events');
    return {
      visible: Boolean(popup?.getClientRects().length),
      retained: Boolean(draft),
      draft: draft?.value ?? null,
      events: JSON.parse(output?.textContent ?? '[]') as LifecycleEvent[]
    };
  });
}

/** Replays changes to ellipsis ownership without an outside press changing tooltip state. */
export async function observeTypographyTooltipLifecycle(page: Page, profile: LifecycleProfile) {
  const field = page.locator('#lifecycle-text');
  const toggle = page.locator('#lifecycle-toggle');
  const draft = page.locator('#tooltip-draft');
  const start = new Date('2026-01-01T00:00:00Z');
  await page.clock.install({ time: start });
  const paused = new Date(start.valueOf() + 1000);
  await page.clock.pauseAt(paused);
  await field.hover();

  const frames: Record<string, Awaited<ReturnType<typeof snapshot>>> = {};
  let observedEvents = 0;

  /** Reads changes from the current action, after measurement and trigger delays. */
  async function record(action: string, duration = 250) {
    const state = await snapshot(page, duration);
    frames[action] = { ...state, events: state.events.slice(observedEvents) };
    observedEvents = state.events.length;
  }

  await record('initial');
  if (profile === 'release-pending-focus') {
    await field.focus();
    await toggle.dispatchEvent('click');
    await record('released-before-focus-delay', 60);
    await record('after-focus-delay');
    return frames;
  }

  if (profile === 'release-default' || profile === 'release-rejected-request') {
    const rejectRequest = profile === 'release-rejected-request';
    if (rejectRequest) {
      await field.dispatchEvent('click');
      await record('open');
    }

    await draft.fill('Edited popup draft');
    if (rejectRequest) {
      await toggle.dispatchEvent('click');
      await record('controlled-closed');
      await field.dispatchEvent('click');
      await record('rejected-open-request');
    }

    await toggle.dispatchEvent('click');
    await record('released');
    await field.dispatchEvent('click');
    await record('reopened');
    return frames;
  }

  if (profile === 'pending-focus') {
    await page.evaluate(() => {
      document.getElementById('lifecycle-text')?.focus();
      document.getElementById('lifecycle-toggle')?.click();
    });
    await record('disabled-before-delay');
    await field.evaluate(node => node.blur());
    await toggle.dispatchEvent('click');
    await record('restored');
    await field.focus();
    await record('new-focus');
    return frames;
  }

  if (profile === 'fits') {
    await field.dispatchEvent('click');
    await record('fitting-click');
    await toggle.dispatchEvent('click');
    await page.mouse.move(0, 0);
    await field.hover();
    await record('truncated');
    return frames;
  }

  if (profile !== 'expanded-closed') {
    if (profile !== 'controlled-open') await field.dispatchEvent('click');
    await record('open');
    await draft.fill('Edited popup draft');
  }
  await toggle.dispatchEvent('click');
  await record('inactive');

  if (profile === 'expanded-closed') {
    await field.dispatchEvent('click');
    await record('inactive-click');
  }
  await toggle.dispatchEvent('click');
  await page.mouse.move(0, 0);
  await field.hover();
  await record('restored');
  if (profile !== 'collapsible' && profile !== 'controlled-open') {
    await field.dispatchEvent('click');
    await record('new-click');
  }
  return frames;
}
