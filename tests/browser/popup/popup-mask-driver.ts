// Observes the physical mask and dismissal requests in both popup implementations.
import type { Page } from '@playwright/test';

export const popupMaskProfiles = [
  'dropdown', 'tabs', 'tooltip', 'popover', 'popconfirm',
  'tooltip-shared', 'popconfirm-shared', 'dropdown-destroy', 'dropdown-motion', 'tabs-motion'
] as const;
export type PopupMaskProfile = typeof popupMaskProfiles[number];

export const popupMaskCss = `
  :is(.ant-dropdown-mask, .ant-tabs-dropdown-mask, .ant-tooltip-mask, .ant-popover-mask) {
    position: fixed;
    inset: 0;
    background: rgb(48 63 83 / 20%);
  }
  .probe-mask-motion-appear-active,
  .probe-mask-motion-enter-active,
  .probe-mask-motion-leave-active {
    animation: probe-mask-animation 60s linear both paused;
  }
  @keyframes probe-mask-animation {
    from { opacity: 0.65; }
    to { opacity: 1; }
  }
`;

export type PopupMaskEvent = ['request' | 'mask-complete', boolean]
  | ['inside' | 'appear' | 'enter' | 'leave'];

/** Identifies which native popup owns the mask. */
export function getMaskCase(profile: PopupMaskProfile) {
  const family = profile.split('-')[0];
  const shared = profile.endsWith('-shared');
  const animated = profile.endsWith('-motion');
  const destroy = profile.endsWith('-destroy');
  const prefix = family === 'tabs' ? 'ant-tabs-dropdown'
    : family === 'popconfirm' ? 'ant-popover' : 'ant-' + family;
  return { family, shared, animated, destroy, selector: '.' + prefix + '-mask' };
}

/** Uses real mouse and keyboard actions alongside controlled owner changes. */
export async function observePopupMask(page: Page, profile: PopupMaskProfile) {
  const sample = getMaskCase(profile);
  const mask = page.locator(sample.selector);
  const shell = page.locator('.probe-mask-popup');
  const events = page.locator('#probe-mask-events');
  const frames: Array<{
    step: string;
    mask: { inPortal: boolean; nextIsPopup: boolean; zIndex: string; color: string; hit: boolean } | null;
    events: PopupMaskEvent[];
  }> = [];

  /** Samples settled DOM without coupling visibility checks to an animation duration. */
  async function record(step: string) {
    const current = await mask.evaluateAll(nodes => {
      const element = nodes[0];
      if (!(element instanceof HTMLElement)) return null;
      return {
        inPortal: Boolean(element.closest('#probe-mask-portal')),
        nextIsPopup: Boolean(element.nextElementSibling?.classList.contains('probe-mask-popup')),
        zIndex: element.style.zIndex,
        color: element.style.color,
        hit: element.ownerDocument.elementFromPoint(20, 620) === element
      };
    });
    frames.push({ step, mask: current, events: JSON.parse(await events.innerText()) });
  }

  /** Changes props without moving focus or creating an unrelated outside press. */
  async function command(name: string) {
    await page.locator('#probe-mask-' + name).dispatchEvent('click');
  }

  /** Waits for the painted phase of a paused animation. */
  async function phase(name: 'appear' | 'enter' | 'leave') {
    await page.waitForFunction(({ selector, active }) => {
      const element = document.querySelector(selector);
      return element?.classList.contains(active) && element.getAnimations().length > 0;
    }, { selector: sample.selector, active: 'probe-mask-motion-' + name + '-active' });
  }

  /** Ends the chosen phase and waits for its public completion. */
  async function finish(open: boolean, count = 1) {
    await mask.dispatchEvent('animationend', { animationName: 'probe-mask-animation' });
    await page.waitForFunction(({ open, count }) => {
      const log = JSON.parse(document.getElementById('probe-mask-events')?.textContent ?? '[]');
      return log.filter(([event, state]: PopupMaskEvent) =>
        event === 'mask-complete' && state === open
      ).length >= count;
    }, { open, count });
    if (!open) await mask.waitFor({ state: 'detached' });
  }

  await events.waitFor({ state: 'attached' });
  await record('initial');
  await command('open');
  await shell.waitFor();

  if (sample.animated) {
    await phase('appear');
    await record('appear');
    await finish(true);
    await record('appeared');
    await command('close');
    await phase('leave');
    await record('leave');
    await command('open');
    await phase('enter');
    await record('interrupt');
    await finish(true, 2);
    await record('entered');
    await command('close');
    await phase('leave');
    await finish(false);
    await record('left');
    return frames;
  }

  await mask.waitFor();
  await page.getByRole('button', { name: 'Inside mask probe' }).click();
  await record('open');

  await page.mouse.click(20, 620);
  await record('outside-locked');
  await command('unlock');
  // An outside pointerdown resets Trigger's press origin without firing a mousedown dismissal.
  await mask.dispatchEvent('pointerdown', { bubbles: true, composed: true, button: 2 });
  await mask.dispatchEvent('contextmenu', { bubbles: true, cancelable: true, button: 2 });
  if (!sample.shared) await mask.waitFor({ state: 'detached' });
  await record('contextmenu-unlocked');

  await command('lock');
  await command('open');
  await mask.waitFor();
  await page.keyboard.press('Escape');
  await mask.waitFor({ state: 'detached' });
  await record('escape-locked');

  await command('open');
  await mask.waitFor();
  await command('disable');
  if (!sample.shared) await mask.waitFor({ state: 'detached' });
  await record('mask-disabled');
  await page.mouse.click(20, 620);
  if (sample.shared) {
    await record('outside-with-shared-mask');
    await page.keyboard.press('Escape');
  }
  await page.waitForFunction(() => {
    const panel = document.querySelector('.probe-mask-popup');
    return !panel || !panel.checkVisibility()
      || Array.from(panel.classList).some(name => name.endsWith('-hidden'));
  });
  await record('closed');
  if (sample.shared) {
    await command('open');
    await shell.waitFor();
    await record('reopened-without-mask');
  }
  return frames;
}
