import type { Page } from '@playwright/test';
import { expect, test } from '../test';
import {
  overlayOwnedPopupCases, overlayOwnedPopupShadowHostId, overlayOwnedPopupTouchCases,
  type OverlayOwnedPopupCase
} from '../fixtures/overlay-owned-popup-cases';
import reference from '../fixtures/ant-design-overlay-owned-popup-reference.json' with { type: 'json' };
import { observeOverlayOwnedPopup } from './overlay-owned-popup-driver';
import { prepareShadowPortal } from './popup-shadow-fixture';

test.use({ viewport: { width: 1200, height: 1000 } });

for (const profile of overlayOwnedPopupCases) {
  test(`${profile.id} treats its child portal as part of the overlay`, async ({ page }) => {
    await page.goto(`/?fixture=overlay-owned-popup&sample=${profile.id}`);
    const shared = 'shared' in profile && profile.shared;
    const source = reference.cases[profile.id];

    const observed = await observeOverlayOwnedPopup(page, profile, shared);

    if (shared && profile.kind === 'tooltip') {
      // The native shared panel handles a genuine outside exit as well as trigger dismissal.
      const outside = source.at(-1);
      if (!outside) {
        throw new Error('Missing the published outside observation');
      }

      expect(outside).toMatchObject({ step: 'outside', panel: true, list: true });
      expect(observed).toEqual([
        ...source.slice(0, -1),
        { ...outside, panel: false, list: false, requests: [...outside.requests, false] }
      ]);
    }
    else {
      expect(observed).toEqual(source);
    }
  });
}

/** Prepares the fixture before its first tap, including the separate shadow portal when used. */
async function loadTouchCase(page: Page, profile: OverlayOwnedPopupCase) {
  await page.goto('/?fixture=overlay-owned-popup&sample=' + profile.id);
  if (profile.sharedShadow) {
    await prepareShadowPortal(page, {
      hostId: overlayOwnedPopupShadowHostId,
      containerAttribute: 'data-owned-overlay-portal',
      outsideLabel: 'Outside in overlay shadow'
    });
  }

  return {
    panel: page.locator('.owned-overlay-panel'),
    trigger: page.locator('#owned-overlay-trigger'),
    owner: page.locator('#owned-overlay-open'),
    inset: page.locator('#owned-overlay-inset'),
    outside: profile.sharedShadow
      ? page.getByRole('button', { name: 'Outside in overlay shadow', exact: true })
      : page.locator('#owned-overlay-outside'),
    option: page.getByRole('option', { name: 'Beta', exact: true }),
    requests: page.locator('#owned-overlay-requests'),
    value: page.locator('#owned-overlay-value')
  };
}

test.describe('owned overlay touch input', () => {
  test.use({ hasTouch: true });
  const profiles: readonly OverlayOwnedPopupCase[] = overlayOwnedPopupTouchCases;
  const rejected = profiles.filter(profile => profile.rejectClose && profile.hideAction?.length);
  const accepted = profiles.filter(profile => profile.rejectClose === false);

  for (const profile of rejected) {
    test(`${profile.id} sends one request per dismissal gesture`, async ({ page }) => {
      const { panel, trigger, inset, outside, option, requests, value } =
        await loadTouchCase(page, profile);

      await trigger.tap();

      await expect(panel).toBeVisible();
      await expect(requests).toHaveText('[true]');
      if (profile.shared) {
        await expect(panel).toHaveClass(/-unique-controlled\b/);
      }
      const isInsidePanel = await option.evaluate(node => Boolean(node.closest('.owned-overlay-panel')));
      expect(isInsidePanel).toBe(false);

      await inset.tap();
      await option.tap();

      await expect(panel).toBeVisible();
      await expect(value).toHaveText('b');
      await expect(requests).toHaveText('[true]');

      await trigger.tap();

      await expect(panel).toBeVisible();
      await expect(requests).toHaveText('[true,false]');

      await option.tap();
      await outside.tap();

      await expect(panel).toBeVisible();
      await expect(requests).toHaveText('[true,false,false]');

      await option.hover();
      await outside.hover();

      await expect(panel).toBeVisible();
      await expect(requests).toHaveText('[true,false,false,false]');
    });
  }

  for (const profile of accepted) {
    test(`${profile.id} stays open through selection and closes on an outside tap`, async ({ page }) => {
      const { panel, trigger, inset, outside, option, requests, value } =
        await loadTouchCase(page, profile);
      await trigger.tap();
      await expect(panel).toBeVisible();

      await inset.tap();
      // A hover leave timer would expire during this interval.
      await page.waitForTimeout(profile.leaveDelay * 1000 + 25);

      await expect(panel).toBeVisible();
      await expect(requests).toHaveText('[true]');

      await option.tap();
      await expect(value).toHaveText('b');
      await expect(requests).toHaveText('[true]');

      await outside.tap();

      await expect(panel).toBeHidden();
      await expect(requests).toHaveText('[true,false]');
    });
  }

  for (const profile of profiles.filter(profile => profile.showAction === undefined)) {
    test(`${profile.id} treats a tap as touch with the native hover trigger`, async ({ page }) => {
      const { panel, trigger, owner, inset, outside, requests } =
        await loadTouchCase(page, profile);

      await trigger.tap();

      await expect(panel).toBeHidden();
      await expect(requests).toHaveText('[]');

      await owner.dispatchEvent('click');
      await expect(panel).toBeVisible();
      await trigger.tap();

      await expect(panel).toBeVisible();
      await expect(requests).toHaveText('[]');

      await inset.tap();
      await expect(panel).toBeVisible();
      await expect(requests).toHaveText('[]');

      await outside.tap();

      await expect(panel).toBeHidden();
      await expect(requests).toHaveText('[false]');
    });
  }

  test('an empty hideAction keeps the confirmation open on outside touch', async ({ page }) => {
    const profile = overlayOwnedPopupTouchCases.find(item => item.id === 'touch-popconfirm-no-hide');
    if (!profile) {
      throw new Error('Missing the touch profile with no hide action');
    }
    const { panel, trigger, outside, option, requests, value } = await loadTouchCase(page, profile);
    await trigger.tap();
    await option.tap();
    await outside.tap();

    await expect(panel).toBeVisible();
    await expect(value).toHaveText('b');
    await expect(requests).toHaveText('[true]');
  });
});
