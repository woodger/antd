// Exercises opening requests before a title becomes available in both runtimes.
import type { Page } from '@playwright/test';
import type { TooltipProps } from '@woodger/antd';

export const tooltipTitleGateProfiles = [
  'untouched', 'click', 'hover', 'canceled-hover', 'hide-only', 'controlled'
] as const;
export type TooltipTitleGateProfile = (typeof tooltipTitleGateProfiles)[number];

/** Supplies the same visibility inputs to the original Tooltip and the package. */
export function tooltipTitleGateOptions(
  profile: TooltipTitleGateProfile,
  title: string | undefined,
  onOpenChange: (next: boolean) => void
): Omit<TooltipProps, 'children'> {
  const hover = profile === 'hover' || profile === 'canceled-hover';
  const trigger = hover ? 'hover' : 'click';
  const options = {
    title,
    defaultOpen: true,
    rootClassName: 'tooltip-title-gate-panel',
    mouseEnterDelay: 0.075,
    mouseLeaveDelay: 0,
    onOpenChange
  };

  if (profile === 'hide-only') {
    return { ...options, trigger: [], hideAction: ['hover'] };
  }

  if (profile === 'controlled') {
    return { ...options, trigger, open: true, popup: 'Direct help' };
  }

  return { ...options, trigger };
}

/** Records popup visibility and callbacks after the trigger and owner updates settle. */
export async function observeTooltipTitleGate(page: Page, profile: TooltipTitleGateProfile) {
  const trigger = page.locator('#tooltip-title-trigger');
  const advance = page.locator('#tooltip-title-next');
  const popup = page.locator('.tooltip-title-gate-panel');
  const eventLog = page.locator('#tooltip-title-events');
  const hover = ['hover', 'canceled-hover', 'hide-only'].includes(profile);

  await trigger.waitFor();
  const now = new Date('2026-01-01T00:00:00Z');
  const paused = new Date(now.valueOf() + 1000);
  await page.clock.install({ time: now });
  await page.clock.pauseAt(paused);

  /** Advances delayed actions and reads the visible surface independently of its markup. */
  async function snapshot(step: string) {
    await page.clock.runFor(150);
    const log = await eventLog.textContent();
    const events: unknown = JSON.parse(log ?? '[]');
    return { step, visible: await popup.isVisible(), events };
  }

  const frames = [await snapshot('initial')];
  if (hover) {
    await trigger.hover();
    if (profile === 'hover') {
      frames.push(await snapshot('hover-without-title'));
    }
    await page.mouse.move(10, 10);
    frames.push(await snapshot('leave-without-title'));
  }
  else if (profile !== 'untouched') {
    await trigger.click();
    frames.push(await snapshot('click-without-title'));
  }

  await advance.dispatchEvent('click');
  frames.push(await snapshot('add-title'));

  if (hover) {
    await trigger.hover();
    frames.push(await snapshot('hover-with-title'));
    await page.mouse.move(10, 10);
    frames.push(await snapshot('leave-with-title'));
  }
  else {
    await trigger.click();
    frames.push(await snapshot('click-with-title'));
  }

  return frames;
}
