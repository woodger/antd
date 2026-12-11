import observation from '../../reference/ant-design-tabs-more-request-host-observation.json'
  with { type: 'json' };
import { expect, test } from '../test';
import {
  armTabsMoreRequestHost,
  captureTabsMoreRequestNodes,
  performTabsMoreRequest,
  prepareTabsMoreRequest,
  readTabsMoreRequest,
  releaseTabsMoreRequestNodes,
  tabsMoreRequestProfiles
} from './tabs-more-request-host-driver';

test.use({
  viewport: observation.reference.viewport,
  locale: observation.reference.locale,
  timezoneId: observation.reference.timeZone,
  reducedMotion: 'reduce'
});

for (const sample of observation.cases) {
  const profile = tabsMoreRequestProfiles.find(profile => profile.id === sample.id);
  if (!profile) throw new Error('Unknown Tabs More request profile ' + sample.id);
  const { id } = profile;

  test(id + ' resolves Tabs More content and focus after a visibility request', async ({ page }) => {
    const query = new URLSearchParams({ fixture: 'tabs-more-request-host', case: id });
    await page.goto('/?' + query);
    await prepareTabsMoreRequest(page, profile);

    for (const [index, { before, after }] of sample.requests.entries()) {
      const action = profile.sequence?.[index] ?? profile.action;
      // Svelte отправляет один запрос на Escape, сохраняя измеренные DOM и фокус.
      const escapeEvents = action === 'escape' ? Array<boolean>(index).fill(false) : undefined;
      const expectedBefore = escapeEvents ? { ...before, events: escapeEvents } : before;
      const expectedAfter = escapeEvents ? { ...after, events: [...escapeEvents, false] } : after;
      const secondHost = index % 2 === 0;
      const nodes = await captureTabsMoreRequestNodes(
        page, profile, secondHost ? 'Edited draft' : 'Edited again'
      );

      try {
        await expect.poll(() => readTabsMoreRequest(page, nodes)).toEqual(expectedBefore);
        await armTabsMoreRequestHost(page, profile, secondHost);
        await expect.poll(() => readTabsMoreRequest(page, nodes)).toEqual(expectedBefore);

        await performTabsMoreRequest(page, action);
        await expect.poll(() => readTabsMoreRequest(page, nodes)).toEqual(expectedAfter);
        if (nodes.panel && !after.panels.some(panel => panel.same)) {
          expect(await nodes.panel.evaluate(node => node.isConnected)).toBe(false);
        }
        if (nodes.mask && !after.masks.some(mask => mask.same)) {
          expect(await nodes.mask.evaluate(node => node.isConnected)).toBe(false);
        }
      }
      finally {
        await releaseTabsMoreRequestNodes(nodes);
      }
    }
  });
}
