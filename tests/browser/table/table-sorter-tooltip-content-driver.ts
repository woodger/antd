// Compares the sorter's requests and applied order while Tooltip content and control change.
import type { Page } from '@playwright/test';
import type { TableSorterTooltipProps } from '@woodger/antd';

export const sorterTooltipContentProfiles = [
  { id: 'header-click', target: 'full-header', interaction: 'click' },
  { id: 'icon-click', target: 'sorter-icon', interaction: 'click' },
  { id: 'header-hover', target: 'full-header', interaction: 'hover' },
  { id: 'header-canceled-hover', target: 'full-header', interaction: 'canceled-hover' },
  { id: 'icon-untouched', target: 'sorter-icon', interaction: 'untouched' }
] as const;

export type SorterTooltipContentProfile = (typeof sorterTooltipContentProfiles)[number];

/** Keeps the authored body fixed while adding a title, controlling it, and releasing control. */
export function sorterTooltipContentOptions(
  profile: SorterTooltipContentProfile, step: number, onOpenChange: (next: boolean) => void
): TableSorterTooltipProps {
  const hover = profile.interaction === 'hover' || profile.interaction === 'canceled-hover';
  return {
    target: profile.target,
    defaultOpen: true,
    title: step === 1 || step >= 4 ? 0 : null,
    ...(step === 2 ? { open: true } : {}),
    popup: 'Direct sorter help',
    rootClassName: 'sorter-content-probe',
    trigger: hover ? 'hover' : 'click',
    mouseEnterDelay: 0.075,
    mouseLeaveDelay: 0,
    onOpenChange
  };
}

/** Records the painted body together with requests and the committed sort direction. */
export async function observeSorterTooltipContent(page: Page, profile: SorterTooltipContentProfile) {
  const fixture = page.locator('[data-table-sorter-tooltip-fixture]');
  const header = fixture.getByRole('columnheader', { name: 'Score' });
  const target = profile.target === 'full-header' ? '.ant-table-column-title'
    : '.ant-table-column-sorter';
  const trigger = header.locator(target);
  const advance = fixture.locator('#sorter-tooltip-step');
  const popup = page.locator('.sorter-content-probe');
  const log = fixture.locator('[data-sorter-tooltip-events]');
  const hover = profile.interaction === 'hover' || profile.interaction === 'canceled-hover';
  const now = new Date('2026-01-01T00:00:00Z');
  const paused = new Date(now.valueOf() + 1000);
  await trigger.waitFor();
  await page.clock.install({ time: now });
  await page.clock.pauseAt(paused);

  /** Waits for the tooltip's delay and reads the live header and popup. */
  async function snapshot(step: string) {
    await page.clock.runFor(150);
    const content = await popup.isVisible() ? await popup.innerText() : null;
    const events: unknown = JSON.parse(await log.textContent() ?? '[]');
    return { step, content, direction: await header.getAttribute('aria-sort'), events };
  }

  /** Uses the selected native trigger, including the icon target inside the sort button. */
  async function activate() {
    if (hover) {
      await trigger.hover();
    }
    else {
      await trigger.click();
    }
  }

  const frames = [await snapshot('initial')];
  if (profile.interaction === 'canceled-hover') {
    await trigger.hover();
    await page.mouse.move(10, 10);
    frames.push(await snapshot('cancel-hover-without-title'));
  }
  else if (profile.interaction !== 'untouched') {
    await activate();
    frames.push(await snapshot('request-without-title'));
    if (hover) {
      await page.mouse.move(10, 10);
    }
  }

  await advance.dispatchEvent('click');
  frames.push(await snapshot('add-title'));
  await activate();
  frames.push(await snapshot('request-with-title'));
  if (hover) {
    await page.mouse.move(10, 10);
    frames.push(await snapshot('leave-with-title'));
  }

  await advance.dispatchEvent('click');
  frames.push(await snapshot('controlled-without-title'));
  await activate();
  if (hover) {
    await page.mouse.move(10, 10);
  }
  frames.push(await snapshot('request-while-controlled'));
  await advance.dispatchEvent('click');
  frames.push(await snapshot('release-without-title'));
  await advance.dispatchEvent('click');
  frames.push(await snapshot('restore-title'));

  return frames;
}
