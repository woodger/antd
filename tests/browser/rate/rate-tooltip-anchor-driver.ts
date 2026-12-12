// Exercises the same Rate tooltip options and DOM interactions in both runtimes.
import type { RateProps, TooltipProps } from '@woodger/antd';
import type { Page } from '@playwright/test';

export const rateTooltipProfiles = ['hover', 'actions', 'styled', 'body'] as const;
export type RateTooltipProfile = (typeof rateTooltipProfiles)[number];
export type RateTooltipEvent = ['change', number] | ['open', number, boolean] | ['popup', number];

/** Uses only the public host getter and records the structure of the trigger it receives. */
export function rateTooltipHost(trigger: HTMLElement) {
  const portal = document.getElementById('rate-tooltip-portal');
  if (!portal) {
    throw new Error('Missing Rate tooltip portal');
  }
  portal.dataset.anchor = `${trigger.tagName}:${trigger.parentElement?.id}`;
  return portal;
}

/** Supplies strings or per-star actions, with a title update while the trigger remains focused. */
export function rateTooltipOptions(
  profile: RateTooltipProfile,
  phase: number,
  emit: (event: RateTooltipEvent) => void,
  getPopupContainer: (trigger: HTMLElement) => HTMLElement,
  triggerAppearance?: Pick<TooltipProps, 'class' | 'style'>
): RateProps['tooltips'] {
  if (profile === 'styled') {
    return [{
      ...triggerAppearance,
      title: phase === 0 ? 'Styled first' : 'Updated first',
      id: 'rate-styled-hint',
      trigger: ['hover', 'focus'],
      openClassName: 'probe-tooltip-open',
      getPopupContainer,
      onOpenChange: open => emit(['open', 0, open])
    }, { title: 'Second', trigger: 'focus' }, 'Third'];
  }

  if (profile === 'body') {
    return [{
      id: 'rate-body-hint',
      defaultOpen: true,
      trigger: 'click',
      popup: 'Direct rating help',
      rootClassName: 'probe-rate-tooltip',
      getPopupContainer,
      ...(phase === 1 ? { open: true } : {}),
      ...(phase === 3 ? { title: 0 } : {}),
      onOpenChange: open => emit(['open', 0, open])
    }];
  }

  if (phase === 3) {
    return undefined;
  }
  if (profile === 'hover') {
    if (phase === 0) {
      return undefined;
    }
    return ['First', phase === 1 ? 'Second' : 'Revised second', 'Third'];
  }

  const triggers = ['focus', 'click', 'contextMenu'] as const;
  const titles = [phase === 0 ? 'First' : 'Revised first', 'Second', 'Third'];
  return triggers.map((trigger, index) => ({
    title: titles[index],
    id: `rate-hint-${index}`,
    trigger,
    open: index === 1 && phase === 2 ? false : undefined,
    openClassName: 'probe-tooltip-open',
    rootClassName: 'probe-rate-tooltip',
    getPopupContainer,
    /** Records the request in relation to the rating and popup content events. */
    onOpenChange: open => emit(['open', index, open]),
    /** Identifies the tooltip whose panel received a click. */
    onPopupClick: () => emit(['popup', index])
  }));
}

/** Checks list structure, CSS gaps, portal and DOM identity alongside the public event trace. */
export async function observeRateTooltipAnchors(page: Page, profile: RateTooltipProfile) {
  const list = page.locator('#rate-anchor');
  const radios = list.getByRole('radio');
  const first = radios.nth(0);
  const second = radios.nth(1);
  const third = radios.nth(2);
  const advance = page.locator('#rate-tooltip-next');
  const outside = page.locator('#rate-tooltip-outside');
  // The React Trigger replaces its entire tooltip container for a direct popup body.
  const popupSelector = profile === 'body' ? '.probe-rate-tooltip' : '[role="tooltip"]';
  await first.waitFor();
  const originalStars = await list.locator('li').elementHandles();
  const originalRadios = await radios.elementHandles();
  const now = new Date('2026-01-01T00:00:00Z');
  const paused = new Date(now.valueOf() + 1000);
  await page.clock.install({ time: now });
  await page.clock.pauseAt(paused);

  /** Waits for queued Tooltip state and reads the rendered result, including hidden cleanup. */
  async function snapshot(step: string) {
    await page.clock.runFor(120);
    return list.evaluate((root, { step, originalStars, originalRadios, popupSelector }) => {
      const stars = [...root.querySelectorAll('li')];
      const controls = [...root.querySelectorAll('[role="radio"]')];
      const popups = [...document.querySelectorAll(popupSelector)];
      const live = popups.filter(node => node.getClientRects().length > 0);
      const portal = document.getElementById('rate-tooltip-portal');
      const eventLog = document.getElementById('rate-tooltip-events');
      const events: unknown = JSON.parse(eventLog?.textContent ?? '[]');

      return {
        step,
        direct: [...root.children].map(node => node.tagName),
        gaps: stars.map(node => getComputedStyle(node).marginInlineEnd),
        retained: stars.every((node, index) => node === originalStars[index])
          && controls.every((node, index) => node === originalRadios[index]),
        focus: controls.findIndex(node => node === document.activeElement),
        checked: controls.map(node => node.getAttribute('aria-checked')),
        openClasses: stars.flatMap((star, index) =>
          star.classList.contains('probe-tooltip-open') ? [index] : []),
        described: stars.flatMap((star, index) => {
          const attributes = [star, controls[index]].map(node => node.getAttribute('aria-describedby'));
          const ids = attributes.join(' ').split(/\s+/);
          return live.some(popup => popup.id && ids.includes(popup.id)) ? [index] : [];
        }),
        popups: live.map(node => ({
          text: node.textContent.trim(),
          target: portal?.contains(node) ? 'portal' : root.contains(node) ? 'rating' : 'page'
        })),
        portalTrigger: portal?.dataset.anchor ?? null,
        events
      };
    }, { step, originalStars, originalRadios, popupSelector });
  }

  try {
    const frames = [await snapshot('initial')];
    if (profile === 'hover') {
      await advance.dispatchEvent('click');
      await second.hover();
      frames.push(await snapshot('add-tooltips'));
      await advance.dispatchEvent('click');
      frames.push(await snapshot('update-title'));
      await second.click();
      frames.push(await snapshot('rate-by-click'));
      await page.mouse.move(10, 10);
      frames.push(await snapshot('leave-star'));
      await second.hover();
      frames.push(await snapshot('reopen-by-hover'));
      await advance.dispatchEvent('click');
      frames.push(await snapshot('remove-tooltips'));
    }
    else if (profile === 'actions') {
      await first.focus();
      frames.push(await snapshot('focus'));
      await advance.dispatchEvent('click');
      frames.push(await snapshot('update-title'));
      await second.click();
      frames.push(await snapshot('open-by-click'));
      await page.getByRole('tooltip', { name: 'Second', exact: true }).click();
      frames.push(await snapshot('click-popup'));
      await outside.click();
      frames.push(await snapshot('outside-click'));
      await third.click({ button: 'right' });
      frames.push(await snapshot('context-menu'));
      await outside.click();
      frames.push(await snapshot('outside-context-menu'));
      await advance.dispatchEvent('click');
      await second.click();
      frames.push(await snapshot('reject-open-request'));
    }
    else if (profile === 'styled') {
      await first.focus();
      frames.push(await snapshot('focus-styled'));
      await advance.dispatchEvent('click');
      frames.push(await snapshot('update-styled'));
      await outside.focus();
      frames.push(await snapshot('blur-styled'));
    }
    else {
      await first.click();
      frames.push(await snapshot('click-without-title'));
      await advance.dispatchEvent('click');
      frames.push(await snapshot('controlled-open'));
      await first.click();
      frames.push(await snapshot('controlled-click'));
      await advance.dispatchEvent('click');
      frames.push(await snapshot('release-open'));
      await advance.dispatchEvent('click');
      frames.push(await snapshot('restore-title'));
      await first.click();
      frames.push(await snapshot('click-with-title'));
    }
    return frames;
  }
  finally {
    await Promise.all([...originalStars, ...originalRadios].map(node => node.dispose()));
  }
}
