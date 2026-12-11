// Compares the focus and hover actions on measured Typography text and its tooltip.
import type { Page } from '@playwright/test';
import { settleDismissal } from '../popup/overlay-dismiss-host-driver.ts';

type FocusStep = 'focus-text' | 'focus-popup' | 'focus-outside'
  | 'hover-text' | 'leave-text' | 'touch-text';

export interface TypographyTooltipFocusProfile {
  trigger: 'focus' | 'mixed';
  portal?: true;
  inherited?: true;
  css?: true;
  steps: readonly FocusStep[];
}

const focusSteps = ['focus-text', 'focus-popup', 'focus-outside', 'focus-text'] as const;

export const typographyTooltipFocusProfiles = {
  'focus-inline': { trigger: 'focus', steps: focusSteps },
  'focus-portaled': { trigger: 'focus', portal: true, steps: focusSteps },
  'focus-inherited': { trigger: 'focus', inherited: true, steps: focusSteps },
  'focus-css': { trigger: 'focus', css: true, steps: ['hover-text', ...focusSteps] },
  'mixed-blur': { trigger: 'mixed', steps: ['focus-text', 'hover-text', 'focus-outside'] },
  'mixed-leave': { trigger: 'mixed', steps: ['focus-text', 'hover-text', 'leave-text'] },
  'mixed-touch': { trigger: 'mixed', steps: ['touch-text', 'touch-text'] }
} as const satisfies Record<string, TypographyTooltipFocusProfile>;

export type TypographyTooltipFocusCase = keyof typeof typographyTooltipFocusProfiles;

export const focusText = 'A deliberately long Typography line that cannot fit the selected width.';

/** Runs each gesture independently to expose its visibility request. */
async function actOnTooltip(page: Page, step: FocusStep) {
  const text = page.locator('#ellipsis-focus-text');
  const outside = page.locator('#ellipsis-focus-outside');

  if (step === 'focus-text') await text.focus();
  else if (step === 'focus-outside') await outside.focus();
  else if (step === 'hover-text') await text.hover();
  else if (step === 'leave-text') await outside.hover();
  else if (step === 'touch-text') await text.dispatchEvent('touchstart');
  else await page.locator('#ellipsis-focus-content:visible').focus();
}

/** Records the panel, active element, and both visibility callbacks after each gesture. */
export async function observeTypographyTooltipFocus(
  page: Page,
  profile: TypographyTooltipFocusProfile
) {
  const frames = [];
  await page.locator('#ellipsis-focus-text').waitFor();

  for (const step of profile.steps) {
    await actOnTooltip(page, step);
    await settleDismissal(page);

    const open = await page.getByRole('tooltip').isVisible();
    const focus = await page.evaluate(() => document.activeElement?.id ?? '');
    const log = await page.locator('#ellipsis-focus-events').textContent();
    const events = JSON.parse(log ?? '[]') as [string, boolean][];
    frames.push({ step, open, focus, events });
  }

  return frames;
}
