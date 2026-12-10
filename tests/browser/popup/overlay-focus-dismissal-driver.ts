// Separates an outside press that retains focus from blur and Escape.
import type { Page } from '@playwright/test';
import { settleDismissal } from './overlay-dismiss-host-driver.ts';

export interface OverlayFocusDismissalProfile {
  id: string;
  family: 'tooltip' | 'popover' | 'popconfirm' | 'typography';
  inherit?: true;
  shared?: true;
  changeHideAction?: true;
}

export const overlayFocusDismissalProfiles = [
  { id: 'tooltip-local', family: 'tooltip' },
  { id: 'tooltip-provider', family: 'tooltip', inherit: true },
  { id: 'tooltip-shared', family: 'tooltip', inherit: true, shared: true },
  { id: 'popover-local', family: 'popover' },
  { id: 'popover-shared', family: 'popover', inherit: true, shared: true },
  { id: 'popconfirm-provider', family: 'popconfirm', inherit: true },
  { id: 'popconfirm-shared', family: 'popconfirm', shared: true },
  { id: 'typography-local', family: 'typography' },
  { id: 'tooltip-change-hide-action', family: 'tooltip', changeHideAction: true }
] as const satisfies readonly OverlayFocusDismissalProfile[];

/** Captures the requests, focus and visibility after each user-visible transition. */
export async function observeOverlayFocusDismissal(
  page: Page,
  profile: OverlayFocusDismissalProfile
) {
  const anchor = page.locator('#focus-dismissal-anchor');
  const outside = page.locator('#focus-dismissal-outside');
  const popup = page.locator('.focus-dismissal-panel');
  const output = page.locator('#focus-dismissal-events');

  /** Reads focus and the active shared surface after position and visibility settle. */
  async function record() {
    await settleDismissal(page);
    return {
      visible: await popup.isVisible(),
      shared: await popup.and(page.locator('[class*="-unique-controlled"]')).isVisible(),
      focus: await page.evaluate(() => document.activeElement?.id ?? null),
      requests: JSON.parse(await output.innerText()) as boolean[]
    };
  }

  if (profile.family === 'typography') {
    // Native CSS ellipsis measures overflow on the first hover.
    await anchor.hover();
    await settleDismissal(page);
  }
  await anchor.focus();
  await popup.waitFor();
  const opened = await record();
  if (opened.shared !== Boolean(profile.shared)) {
    throw new Error('The profile opened in the wrong popup surface');
  }

  await outside.click();
  const pressed = await record();

  if (profile.changeHideAction) {
    await page.locator('#focus-dismissal-change').dispatchEvent('click');
    const changed = await record();

    await outside.click();
    return { opened, pressed, changed, pressedAfterChange: await record() };
  }

  await outside.focus();
  const blurred = await record();

  await anchor.focus();
  await popup.waitFor();
  await page.keyboard.press('Escape');
  return { opened, pressed, blurred, escaped: await record() };
}
