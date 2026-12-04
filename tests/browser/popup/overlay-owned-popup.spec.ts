import { expect, test } from '../test';
import { overlayOwnedPopupCases } from '../fixtures/overlay-owned-popup-cases';
import reference from '../fixtures/ant-design-overlay-owned-popup-reference.json' with { type: 'json' };
import { observeOverlayOwnedPopup } from './overlay-owned-popup-driver';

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
