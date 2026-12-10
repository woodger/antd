import observation from '../../reference/ant-design-tour-request-host-observation.json'
  with { type: 'json' };
import { expect, test } from '../test';
import {
  armTourRequestHost, getTourRequestAction, performTourRequest, prepareTourRequest,
  readTourRequest, releaseTourRequestNodes, tourRequestLayerSelectors, tourRequestProfiles
} from './tour-request-host-driver';

test.use({
  viewport: observation.reference.viewport,
  locale: observation.reference.locale,
  timezoneId: observation.reference.timeZone,
  reducedMotion: 'reduce'
});

for (const sample of observation.cases) {
  const profile = tourRequestProfiles.find(profile => profile.id === sample.id);
  if (!profile) throw new Error('Unknown Tour request profile ' + sample.id);

  test(sample.id + ' resolves Tour layers and focus after an action', async ({ page }) => {
    const query = new URLSearchParams({ fixture: 'tour-request-host', case: sample.id });
    await page.goto('/?' + query);

    for (const [index, { before, after }] of sample.requests.entries()) {
      const action = getTourRequestAction(profile, index);
      const nodes = await prepareTourRequest(page, action, index);

      try {
        await expect.poll(() => readTourRequest(page, nodes)).toEqual(before);
        await armTourRequestHost(page, profile, index === 0);
        await expect.poll(() => readTourRequest(page, nodes)).toEqual(before);

        await performTourRequest(page, action, profile.keyboardButton);
        await expect.poll(() => readTourRequest(page, nodes)).toEqual(after);

        for (const layer of Object.keys(tourRequestLayerSelectors) as (keyof typeof after.layers)[]) {
          if (!after.layers[layer]?.same) {
            expect(await nodes[layer].evaluate(node => node.isConnected)).toBe(false);
          }
        }
      }
      finally {
        await releaseTourRequestNodes(nodes);
      }
    }
  });
}
