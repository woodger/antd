import { expect, test } from '../test';
import { overlayOwnedPopupCases } from '../fixtures/overlay-owned-popup-cases';
import reference from '../fixtures/ant-design-overlay-owned-popup-reference.json' with { type: 'json' };
import { observeOverlayOwnedPopup } from './overlay-owned-popup-driver';

test.use({ viewport: { width: 1200, height: 1000 } });

for (const profile of overlayOwnedPopupCases) {
  test(`${profile.id} preserves the original boundary around an owned portal`, async ({ page }) => {
    await page.goto(`/?fixture=overlay-owned-popup&sample=${profile.id}`);

    const observed = await observeOverlayOwnedPopup(page, profile);

    expect(observed).toEqual(reference.cases[profile.id]);
  });
}
