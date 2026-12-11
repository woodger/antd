// Separates focus, hover, touch, outside press, and Escape in the visibility log.
import type { Page } from '@playwright/test';
import { settleDismissal } from './overlay-dismiss-host-driver.ts';

export interface OverlayFocusDismissalProfile {
  id: string;
  family: 'tooltip' | 'popover' | 'popconfirm' | 'typography';
  inherit?: true;
  shared?: true;
  changeHideAction?: true;
  trigger?: readonly ['hover', 'focus'];
  gesture?: 'hover-popup-and-blur' | 'hover-anchor-and-blur' | 'leave-anchor' | 'touch';
  portal?: true;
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
  { id: 'tooltip-change-hide-action', family: 'tooltip', changeHideAction: true },
  { id: 'tooltip-hovered-popup-blur', family: 'tooltip', gesture: 'hover-popup-and-blur' },
  {
    id: 'tooltip-hovered-portal-blur', family: 'tooltip',
    gesture: 'hover-popup-and-blur', portal: true
  },
  {
    id: 'tooltip-hovered-anchor-blur', family: 'tooltip',
    trigger: ['hover', 'focus'], gesture: 'hover-anchor-and-blur'
  },
  {
    id: 'tooltip-focused-anchor-leave', family: 'tooltip',
    trigger: ['hover', 'focus'], gesture: 'leave-anchor'
  },
  {
    id: 'tooltip-hover-focus-touch', family: 'tooltip',
    trigger: ['hover', 'focus'], gesture: 'touch'
  },
  {
    id: 'popconfirm-hover-focus-touch', family: 'popconfirm',
    trigger: ['hover', 'focus'], gesture: 'touch'
  }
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

  if (profile.gesture === 'touch') {
    await anchor.dispatchEvent('touchstart');
    const touched = await record();
    await anchor.dispatchEvent('touchstart');
    return { touched, touchedAgain: await record() };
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
  if (profile.portal) {
    const portaledPopup = page.locator('#focus-dismissal-host .focus-dismissal-panel');
    if (!await portaledPopup.isVisible()) {
      throw new Error('The popup did not mount in the configured container');
    }
  }

  if (profile.gesture) {
    const hoverTarget = profile.gesture === 'hover-popup-and-blur' ? popup : anchor;
    await hoverTarget.hover();
    const hovered = await record();

    if (profile.gesture === 'leave-anchor') await outside.hover();
    else await outside.focus();

    return { opened, hovered, dismissed: await record() };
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
