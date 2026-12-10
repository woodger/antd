// Exercises mask clicks and focus dismissal through the same gestures in React and Svelte.
import type { Page } from '@playwright/test';
import { settleDismissal } from '../popup/overlay-dismiss-host-driver.ts';

export interface TypographyTooltipMaskProfile {
  id: string;
  trigger: 'click' | 'focus';
  mask?: false;
  locked?: true;
  portal?: true;
  shared?: true;
  localTrigger?: true;
}

export const typographyTooltipMaskProfiles = [
  { id: 'click-inline', trigger: 'click' },
  { id: 'click-portal', trigger: 'click', portal: true },
  { id: 'click-locked', trigger: 'click', locked: true },
  { id: 'focus-inline', trigger: 'focus' },
  { id: 'focus-portal', trigger: 'focus', portal: true },
  { id: 'focus-portal-local', trigger: 'focus', portal: true, localTrigger: true },
  { id: 'focus-unmasked', trigger: 'focus', mask: false },
  { id: 'focus-shared', trigger: 'focus', shared: true }
] as const satisfies readonly TypographyTooltipMaskProfile[];

const maskPoint = { x: 16, y: 613 };

/** Records visibility and callback order after a physical click or a later focus transfer. */
export async function observeTypographyTooltipMask(
  page: Page,
  profile: TypographyTooltipMaskProfile
) {
  const anchor = page.locator('#ellipsis-mask-anchor');
  const mask = page.locator('.ant-tooltip-mask');
  const popup = page.getByRole('tooltip');
  const outside = page.locator('#ellipsis-mask-outside');
  const events = page.locator('#ellipsis-mask-events');

  /** Samples the open panel and actual focus after the action has settled. */
  async function record() {
    await settleDismissal(page);
    return {
      popup: await popup.isVisible(),
      mask: await mask.isVisible(),
      // A physical click on an inline mask can retain the focusable ancestor.
      focus: profile.trigger === 'focus'
        ? await page.evaluate(() => document.activeElement?.id ?? null) : null,
      events: JSON.parse(await events.innerText()) as boolean[]
    };
  }

  await anchor.hover();
  await settleDismissal(page);
  if (profile.trigger === 'click') {
    await anchor.click();
  }
  else {
    await anchor.focus();
  }
  await popup.waitFor();
  const opened = await record();

  if (profile.trigger === 'click') {
    const hit = await mask.evaluate((element, { x, y }) =>
      element.ownerDocument.elementFromPoint(x, y) === element, maskPoint);
    if (!hit) {
      throw new Error('The mask does not receive pointer events at the click position');
    }
    await page.mouse.click(maskPoint.x, maskPoint.y);
    const pressed = await record();

    await page.keyboard.press('Escape');
    return { opened, pressed, escaped: await record() };
  }

  // Dispatch the press separately so a real blur cannot conceal a premature dismissal.
  const surface = profile.mask === false ? outside : mask;
  await surface.dispatchEvent('pointerdown', { button: 0, composed: true, pointerType: 'mouse' });
  await surface.dispatchEvent('mousedown', { button: 0, composed: true });
  const pressed = await record();

  await outside.focus();
  return { opened, pressed, blurred: await record() };
}
