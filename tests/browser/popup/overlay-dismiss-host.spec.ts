import observation from '../../reference/ant-design-overlay-dismiss-host-observation.json'
  with { type: 'json' };
import {
  dismissOverlay, disposeDismissal, overlayDismissProfiles, prepareDismissal, readDismissal,
  resolveDismissal, settleDismissal, switchPassiveHost
} from './overlay-dismiss-host-driver';
import { expect, test } from '../test';

test.use({
  viewport: observation.reference.viewport,
  locale: observation.reference.locale,
  timezoneId: observation.reference.timeZone,
  reducedMotion: 'reduce'
});

type DismissFrame = (typeof observation.cases)[number]['initial' | 'after'];

/** The native portal keeps the original surface and its edited draft when it changes hosts. */
function nativeFrame(frame: DismissFrame, initial: DismissFrame) {
  return {
    ...frame,
    panels: frame.panels.map(panel => ({ ...panel, same: true, draft: initial.panels[0]?.draft }))
  };
}

for (const { id, initial, after, resolved } of observation.cases) {
  const profile = overlayDismissProfiles.find(sample => sample.id === id);
  if (!profile) throw new Error('Unknown overlay dismissal profile ' + id);

  test(`${id} follows the controlled overlay host after dismissal`, async ({ page }) => {
    const query = new URLSearchParams({ fixture: 'overlay-dismiss-host', sample: id });
    await page.goto('/?' + query);

    const elements = await prepareDismissal(page);
    try {
      await expect.poll(() => readDismissal(page, elements)).toEqual(initial);
      if (profile.host === 'passive') {
        await switchPassiveHost(page);
        await settleDismissal(page);
        await expect.poll(() => readDismissal(page, elements)).toEqual(initial);
      }

      await dismissOverlay(page, profile.action);
      await expect.poll(() => readDismissal(page, elements)).toEqual(nativeFrame(after, initial));
      if (resolved) {
        await resolveDismissal(page);
        await expect.poll(() => readDismissal(page, elements)).toEqual(nativeFrame(resolved, initial));
      }
    }
    finally {
      await disposeDismissal(elements);
    }
  });
}
