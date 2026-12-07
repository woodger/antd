// Runs the same pointer movements on both implementations with the child Select in a separate portal.
import type { Locator, Page } from '@playwright/test';
import {
  dropdownShadowHostId, type DropdownOwnedPopupCase
} from '../fixtures/dropdown-owned-popup-cases.ts';
import { prepareShadowPortal } from '../popup/popup-shadow-fixture.ts';

/** Saves the coordinates while the node exists so a premature close can be observed. */
async function center(locator: Locator) {
  const bounds = await locator.boundingBox();
  if (!bounds) {
    throw new Error('Expected a visible pointer target');
  }

  return { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 };
}

/** Samples rendered visibility and requests after a possible hover delay has elapsed. */
async function snapshot(page: Page, step: string, delay = 0) {
  if (delay > 0) {
    await page.waitForTimeout(delay * 1000);
  }

  return page.evaluate(async ({ step, hostId }) => {
    await new Promise<void>(resolve => requestAnimationFrame(() => {
      requestAnimationFrame(() => resolve());
    }));

    const root = document.getElementById(hostId)?.shadowRoot ?? document;
    const parent = root.querySelector('.owned-dropdown');
    const child = root.querySelector('.ant-select-dropdown');
    const requests = root.querySelector('#owned-requests');
    const focused = root.activeElement ?? document.activeElement;
    return {
      step,
      parentVisible: Boolean(parent?.checkVisibility({ visibilityProperty: true })),
      childVisible: Boolean(child?.checkVisibility({ visibilityProperty: true })),
      value: root.querySelector('#owned-value')?.textContent,
      focus: focused?.getAttribute('aria-label') || focused?.id || focused?.tagName,
      requests: JSON.parse(requests?.textContent ?? '[]') as [boolean, string][]
    };
  }, { step, hostId: dropdownShadowHostId });
}

/** Follows the child portal back to the original surface and then leaves the parent entirely. */
async function moveThroughPortal(page: Page, option: Locator, profile: DropdownOwnedPopupCase) {
  const choice = await center(option);
  const inset = await center(page.locator('#owned-inset'));
  const outside = await center(profile.sharedShadow
    ? page.getByRole('button', { name: 'Outside in Dropdown shadow' })
    : page.locator('#owned-outside'));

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

  for (const { step, point } of moves) {
    await page.mouse.move(point.x, point.y);
    states.push(await snapshot(page, step, profile.leaveDelay));
  }
  return states;
}

/** Separates the popup departure from trigger entry and any delayed reopening. */
async function returnToTrigger(page: Page, option: Locator, profile: DropdownOwnedPopupCase) {
  const states = [await snapshot(page, 'open')];
  if (profile.returnFrom === 'child') {
    await option.hover();
    states.push(await snapshot(page, 'child', profile.leaveDelay));
  }

  await page.locator('#owned-trigger').hover();
  states.push(await snapshot(page, 'trigger'));
  const delay = profile.enterDelay ?? profile.leaveDelay;
  if (delay > 0) {
    states.push(await snapshot(page, 'after-delay', delay));
  }

  return states;
}

/** Selects a portaled option before pressing a genuinely outside control. */
async function selectInPortal(page: Page, option: Locator) {
  const states = [await snapshot(page, 'open')];
  await page.getByRole('combobox', { name: 'Portaled choice', exact: true }).focus();
  states.push(await snapshot(page, 'focus-child'));

  const choice = await center(option);
  await page.mouse.click(choice.x, choice.y);
  states.push(await snapshot(page, 'select-child'));

  await page.locator('#owned-outside').click();
  states.push(await snapshot(page, 'outside'));
  return states;
}

/** Exercises only a child whose popup is physically outside the Dropdown panel. */
export async function observeDropdownOwnedPopup(page: Page, profile: DropdownOwnedPopupCase) {
  if (profile.sharedShadow) {
    await prepareShadowPortal(page, {
      hostId: dropdownShadowHostId,
      containerAttribute: 'data-dropdown-portal',
      outsideLabel: 'Outside in Dropdown shadow'
    });
  }

  await page.mouse.move(1100, 900);
  const trigger = page.locator('#owned-trigger');
  if (profile.ownerOpens) {
    await page.locator('#owned-open').dispatchEvent('click');
  }
  else if (profile.action === 'click') {
    await trigger.click();
  }
  else {
    await trigger.hover();
  }

  if (profile.action === 'hover') {
    await page.locator('#owned-inset').hover();
  }
  const option = page.getByRole('option', { name: 'Beta', exact: true });
  await option.waitFor();
  if (await option.evaluate(node => Boolean(node.closest('.owned-dropdown')))) {
    throw new Error('Expected the Select to use a separate portal');
  }

  if (profile.returnFrom) {
    return returnToTrigger(page, option, profile);
  }

  return profile.action === 'hover' ? moveThroughPortal(page, option, profile)
    : selectInPortal(page, option);
}
