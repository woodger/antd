import observation from '../../reference/ant-design-popup-point-container-observation.json'
  with { type: 'json' };
import {
  changePointDestination, leavePointTrigger, moveWithinPointTrigger,
  openPointContainer, pointContainerProfiles, preparePointNodes,
  readPointContainer, readPointEvents, scrollPointDestination
} from '../popup-point-container';
import { expect, test } from '../test';

test.use({
  viewport: observation.reference.viewport,
  locale: observation.reference.locale,
  timezoneId: observation.reference.timeZone,
  reducedMotion: 'reduce'
});

for (const { id, stationary, retargeted } of observation.cases) {
  const profile = pointContainerProfiles.find(item => item.id === id);
  if (!profile) throw new Error(`Unknown point container profile ${id}`);
  const gesture = profile.trigger === 'hover' ? 'hover' : 'context menu';
  const action = profile.firstOpen ? `opens on its first ${gesture}` : `repeats ${gesture}`;

  for (const move of [false, true]) {
    const destination = move ? 'after a destination change' : 'at its current host';
    test(`${id} ${action} ${destination}`, async ({ page }) => {
      const query = new URLSearchParams({ fixture: 'popup-point-container', sample: id });
      await page.goto('/?' + query);

      const panel = page.locator('.point-container-panel:popover-open');
      if (profile.firstOpen && move) await changePointDestination(page, profile);
      await openPointContainer(page, true, profile);
      await expect(panel).toHaveCount(1);
      const nodes = await preparePointNodes(panel, profile);

      try {
        const source = move ? retargeted : stationary;
        if (!profile.firstOpen) {
          await expect.poll(() => readPointContainer(panel, nodes)).toEqual(source.before);

          if (move) await changePointDestination(page, profile);
          await moveWithinPointTrigger(page);
          await expect.poll(() => readPointContainer(panel, nodes)).toEqual(source.before);

          if (profile.trigger === 'hover') {
            await leavePointTrigger(page);
            await expect.poll(() => readPointContainer(panel, nodes)).toEqual(source.before);
          }
          await openPointContainer(page, false, profile);
        }

        // Нативная панель переносит черновик. При удалении прежнего хоста фокус уходит, как в эталоне.
        const draft = stationary.after.draft;
        const focused = move && profile.destination === 'replaced'
          ? source.after.draft?.focused : draft?.focused;
        const expected = {
          ...source.after,
          samePanel: stationary.after.samePanel,
          draft: draft && { ...draft, focused }
        };
        await expect(panel).toHaveCount(1);
        await expect.poll(() => readPointContainer(panel, nodes)).toEqual(expected);
        if (move && profile.destination === 'replaced') {
          await expect(page.locator('#point-host-one')).toHaveCount(0);
        }
        if (source.scroll) {
          const { events } = source.scroll;
          await scrollPointDestination(page, '#point-host-one');
          await expect.poll(() => readPointContainer(panel, nodes)).toEqual(expected);

          await scrollPointDestination(page, '#point-host-shadow');
          await expect(panel).toHaveCount(0);
          await expect.poll(() => readPointEvents(page)).toEqual(events);
        }
        else {
          await page.keyboard.press('Escape');
          await expect(panel).toHaveCount(0);
        }
      }
      finally {
        await nodes.panel.dispose();
        await nodes.draft?.dispose();
      }
    });
  }
}
