import type { Page } from '@playwright/test';

export const delayOwnerWidgets = [
  'tooltip', 'typography', 'popover', 'popconfirm', 'dropdown', 'slider'
] as const;
export const delayOwnerProfiles = [
  { id: 'claim-enter', action: 'enter', defaultOpen: false, initialOpen: undefined, nextOpen: false },
  { id: 'claim-blur', action: 'blur', defaultOpen: true, initialOpen: undefined, nextOpen: true },
  { id: 'reopen', action: 'enter', defaultOpen: true, initialOpen: true, nextOpen: false },
  { id: 'already-open', action: 'enter', defaultOpen: false, initialOpen: undefined, nextOpen: true },
  { id: 'default-enter', action: 'enter', defaultOpen: false, initialOpen: false, nextOpen: false },
  { id: 'attach-hover', action: 'slider-enter', defaultOpen: false,
    initialOpen: false, nextOpen: false },
  { id: 'attach-default-hover', action: 'slider-enter', defaultOpen: false,
    initialOpen: false, nextOpen: false },
  { id: 'attach-leave', action: 'slider-leave', defaultOpen: true,
    initialOpen: true, nextOpen: true }
] as const;
export type DelayOwnerProfile = (typeof delayOwnerProfiles)[number];
export const delayOwnerText = 'A long Typography paragraph used to measure an ellipsis before the overlay action.';
export const delayOwnerSeconds = 0.45;

// Schedules the real trigger event, changes its owner, and reads both sides of the deadline.
export async function observeDelayOwner(page: Page, profile: DelayOwnerProfile) {
  const slider = profile.action.startsWith('slider-');
  const trigger = page.locator(slider ? '#delay-slider .ant-slider-handle' : '#delay-trigger').first();
  await trigger.waitFor();
  const start = new Date('2026-01-01T00:00:00Z');
  const pause = new Date('2026-01-01T00:00:01Z');
  await page.clock.install({ time: start });
  await page.clock.pauseAt(pause);

  if (slider) {
    const bounds = await trigger.boundingBox();
    if (!bounds) throw new Error('Missing Slider handle');
    await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
    if (profile.action === 'slider-leave') {
      await page.clock.runFor(50);
      await page.mouse.move(4, 4);
    }
  }
  else {
    // Let CSS ellipsis measure while the trigger actions are still disabled.
    await trigger.hover();
    await page.mouse.move(4, 4);
    await page.clock.runFor(100);
    await page.locator('#arm-delay').dispatchEvent('click');
    if (profile.action === 'blur') {
      await trigger.focus();
      await page.locator('#delay-outside').focus();
    }
    else {
      await trigger.hover();
    }
  }

  if (profile.id === 'default-enter') {
    await page.clock.runFor(149);
    const before = await snapshot(page);
    await page.clock.runFor(1);
    const { events } = await snapshot(page);
    await page.clock.runFor(50);
    const settled = await snapshot(page);
    return [
      { step: 'before-default-delay', ...before },
      { step: 'default-delay-elapsed', events },
      { step: 'settled', ...settled }
    ];
  }

  await page.clock.runFor(150);
  const queued = await snapshot(page);

  await page.locator('#take-control').dispatchEvent('click');
  await page.clock.runFor(250);
  const reassigned = await snapshot(page);

  await page.clock.runFor(150);
  const settled = await snapshot(page);
  return [
    { step: 'queued', ...queued },
    { step: 'reassigned', ...reassigned },
    { step: 'settled', ...settled }
  ];
}

// Reads observable visibility, DOM focus, and the owner's callback sequence together.
function snapshot(page: Page) {
  return page.evaluate(() => {
    const panels = document.querySelectorAll('.delay-owner-popup, .ant-slider-tooltip');
    const popupVisible = Array.from(panels).some(
      element => element.getClientRects().length > 0
        && getComputedStyle(element).visibility === 'visible'
    );

    return {
      visible: popupVisible,
      outsideFocused: document.activeElement?.id === 'delay-outside',
      events: JSON.parse(document.getElementById('delay-events')?.textContent ?? '[]') as unknown[][]
    };
  });
}
