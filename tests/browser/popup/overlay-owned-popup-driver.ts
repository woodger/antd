// Drives the real pointer through the same portal boundary in both libraries.
import type { Locator, Page } from '@playwright/test';
import {
  overlayOwnedPopupShadowHostId, type OverlayOwnedPopupCase
} from '../fixtures/overlay-owned-popup-cases.ts';
import { prepareShadowPortal } from './popup-shadow-fixture.ts';

/** Stores the coordinates while the target is present so premature removal remains observable. */
async function center(locator: Locator) {
  const bounds = await locator.boundingBox();
  if (!bounds) {
    throw new Error('Expected a visible pointer target');
  }

  return { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 };
}

/** Samples visibility, selection and requests after the applicable pointer deadline. */
async function snapshot(page: Page, step: string, delay = 0) {
  if (delay > 0) {
    await page.waitForTimeout(delay * 1000 + 25);
  }

  return page.evaluate(async ({ step, hostId }) => {
    await new Promise<void>(resolve => requestAnimationFrame(() => {
      requestAnimationFrame(() => resolve());
    }));

    const root = document.getElementById(hostId)?.shadowRoot ?? document;
    const panel = root.querySelector('.owned-overlay-panel');
    const list = root.querySelector('.ant-select-dropdown');
    const requests = root.querySelector('#owned-overlay-requests');
    return {
      step,
      panel: Boolean(panel?.checkVisibility({ visibilityProperty: true })),
      list: Boolean(list?.checkVisibility({ visibilityProperty: true })),
      value: root.querySelector('#owned-overlay-value')?.textContent,
      requests: JSON.parse(requests?.textContent ?? '[]') as boolean[]
    };
  }, { step, hostId: overlayOwnedPopupShadowHostId });
}

/** Moves over the two owned surfaces, then leaves through a real outside target. */
async function observeHover(page: Page, option: Locator, profile: OverlayOwnedPopupCase) {
  const choice = await center(option);
  const inset = await center(page.locator('#owned-overlay-inset'));
  const outside = await center(profile.sharedShadow
    ? page.getByRole('button', { name: 'Outside in overlay shadow' })
    : page.locator('#owned-overlay-outside'));
  const states = [await snapshot(page, 'open')];
  const moves = [
    { step: 'child', point: choice },
    { step: 'parent', point: inset },
    { step: 'child-again', point: choice },
    { step: 'outside', point: outside }
  ];
  if (profile.sharedShadow) {
    moves.push({ step: 'child-after-rejection', point: choice });
    moves.push({ step: 'outside-document', point: { x: 1100, y: 900 } });
  }

  const settleDelay = profile.leaveDelay * (profile.shared ? 2 : 1);
  for (const { step, point } of moves) {
    await page.mouse.move(point.x, point.y);
    states.push(await snapshot(page, step, settleDelay));
  }
  return states;
}

/** Measures selection before the genuine outside press dismisses the panel. */
async function observeClick(page: Page, option: Locator, profile: OverlayOwnedPopupCase) {
  if (profile.shared) {
    await option.hover();
  }

  const point = await center(option);
  const states = [await snapshot(page, 'open')];
  await page.mouse.click(point.x, point.y);
  states.push(await snapshot(page, 'select-child'));

  await page.locator('#owned-overlay-outside').click();
  states.push(await snapshot(page, 'outside', profile.shared ? profile.leaveDelay * 2 : 0));
  return states;
}

/** Sets up the trigger and asserts that the visible child is physically portaled. */
export async function observeOverlayOwnedPopup(
  page: Page, profile: OverlayOwnedPopupCase, expectsSharedSurface = false
) {
  if (profile.sharedShadow) {
    await prepareShadowPortal(page, {
      hostId: overlayOwnedPopupShadowHostId,
      containerAttribute: 'data-owned-overlay-portal',
      outsideLabel: 'Outside in overlay shadow'
    });
  }

  await page.mouse.move(1100, 900);
  if (profile.action === 'hover') {
    await page.locator('#owned-overlay-open').dispatchEvent('click');
    await page.locator('#owned-overlay-inset').hover();
  }
  else {
    await page.locator('#owned-overlay-trigger').click();
    if (profile.shared) {
      await page.getByRole('combobox', { name: 'Portaled choice', exact: true }).click();
    }
  }

  const option = page.getByRole('option', { name: 'Beta', exact: true });
  await option.waitFor();
  const sharedSurface = await page.locator('.owned-overlay-panel:visible').evaluate(node =>
    Array.from(node.classList).some(name => name.endsWith('-unique-controlled')));
  if (sharedSurface !== expectsSharedSurface) {
    throw new Error('Expected the overlay to use the configured surface');
  }

  if (await option.evaluate(node => Boolean(node.closest('.owned-overlay-panel')))) {
    throw new Error('Expected the Select to use a separate portal');
  }

  return profile.action === 'hover'
    ? observeHover(page, option, profile) : observeClick(page, option, profile);
}
