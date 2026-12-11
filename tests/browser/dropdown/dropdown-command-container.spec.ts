import observation from '../../reference/ant-design-dropdown-command-container-observation.json'
  with { type: 'json' };
import {
  activateDropdownCommand, changeCommandMarker, dropdownCommandProfiles,
  openDropdownCommand, readDropdownCommand
} from './dropdown-command-container-driver';
import { expect, test } from '../test';

test.use({
  viewport: observation.reference.viewport,
  locale: observation.reference.locale,
  timezoneId: observation.reference.timeZone,
  reducedMotion: 'reduce'
});

for (const { id, stationary, retargeted } of observation.cases) {
  const profile = dropdownCommandProfiles.find(sample => sample.id === id);
  if (!profile) throw new Error(`Unknown Dropdown command profile ${id}`);

  for (const move of [false, true]) {
    const target = move ? 'after the destination changes' : 'at its current host';
    test(`${id} completes a Dropdown command ${target}`, async ({ page }) => {
      const query = new URLSearchParams({ fixture: 'dropdown-command-container', sample: id });
      if (move) query.set('retarget', '');
      await page.goto('/?' + query);

      const panel = page.locator('.command-container-panel:popover-open');
      const { item, nodes } = await openDropdownCommand(page, panel);

      try {
        const source = move ? retargeted : stationary;
        await expect.poll(() => readDropdownCommand(page, nodes)).toEqual(source.before);

        if (move && profile.change === 'marker') {
          await changeCommandMarker(page);
          await expect.poll(() => readDropdownCommand(page, nodes)).toEqual(source.before);
        }

        await activateDropdownCommand(page, item, profile);

        // Реактивный портал переносит живое меню с выбором из контрольного запуска React.
        // В Svelte preventDefault сохраняет изменение хоста и останавливает команду после пункта.
        const expected = {
          ...source.after,
          samePanel: stationary.after.samePanel,
          sameItem: stationary.after.sameItem,
          focused: move && profile.replace ? source.after.focused : stationary.after.focused,
          selected: profile.cancel ? source.before.selected : stationary.after.selected,
          events: profile.cancel ? source.after.events.slice(0, source.before.events.length + 1)
            : source.after.events
        };
        await expect(panel).toHaveCount(source.after.host ? 1 : 0);
        await expect.poll(() => readDropdownCommand(page, nodes)).toEqual(expected);
        if (move) await expect(page.locator('#command-host-two')).toHaveCount(1);
        if (move && profile.replace) await expect(page.locator('#command-host-one')).toHaveCount(0);

        if (source.after.host) {
          await page.keyboard.press('Escape');
          await expect(panel).toHaveCount(0);
        }
      }
      finally {
        await nodes.panel.dispose();
        await nodes.item.dispose();
      }
    });
  }
}
