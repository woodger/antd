import observation from '../../reference/ant-design-color-picker-request-host-observation.json'
  with { type: 'json' };
import { expect, test } from '../test';
import {
  armPaletteRequest,
  capturePaletteRequestNodes,
  paletteRequestProfiles,
  performPaletteRequest,
  preparePaletteRequest,
  readPaletteRequest,
  releasePaletteRequestNodes
} from './color-picker-request-host-driver';

test.use({
  viewport: observation.reference.viewport,
  locale: observation.reference.locale,
  timezoneId: observation.reference.timeZone,
  reducedMotion: 'reduce'
});

for (const sample of observation.cases) {
  const profile = paletteRequestProfiles.find(profile => profile.id === sample.id);
  if (!profile) throw new Error('Unknown ColorPicker request profile ' + sample.id);

  test(sample.id + ' resolves the ColorPicker host and keeps the owner contract', async ({ page }) => {
    const query = new URLSearchParams({ fixture: 'palette-request-host', case: sample.id });
    await page.goto('/?' + query);
    await preparePaletteRequest(page, profile);

    for (const [index, { before, after }] of sample.requests.entries()) {
      const nodes = await capturePaletteRequestNodes(page, profile, index);
      try {
        await expect.poll(() => readPaletteRequest(page, nodes)).toEqual(before);
        await armPaletteRequest(page, profile, index);
        await expect.poll(() => readPaletteRequest(page, nodes)).toEqual(before);

        await performPaletteRequest(page, profile.action, before.events.length);
        await expect.poll(() => readPaletteRequest(page, nodes)).toEqual(after);
        if (nodes.draft && !after.draft?.same) {
          expect(await nodes.draft.evaluate(node => node.isConnected)).toBe(false);
        }
        if (nodes.panel && after.panel && !after.panel.same) {
          expect(await nodes.panel.evaluate(node => node.isConnected)).toBe(false);
        }
      }
      finally {
        await releasePaletteRequestNodes(nodes);
      }
    }
  });
}
