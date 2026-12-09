import observation from '../../reference/ant-design-submenu-selection-container-observation.json'
  with { type: 'json' };
import {
  armSubmenuSelection, disposeSubmenuSurfaces, performSubmenuSelection, prepareSubmenuSelection,
  readSubmenuSelection, readSubmenuSelectionEvents, submenuSelectionProfiles,
  type SubmenuSelectionProfile
} from './submenu-selection-container-driver';
import { expect, test } from '../test';

test.use({
  viewport: observation.reference.viewport,
  locale: observation.reference.locale,
  timezoneId: observation.reference.timeZone,
  reducedMotion: 'reduce'
});

/** Keeps the source callbacks for selection and for actual submenu keys. */
function expectedEvents(profile: SubmenuSelectionProfile, events: readonly unknown[][]) {
  // React's Enter path requests opening the selected leaf key as if it were a submenu.
  return events.filter(([name, keys]) => !(profile.action === 'enter' && name === 'open'
    && Array.isArray(keys) && keys.includes('alpha')));
}

for (const { id, stationary, retargeted } of observation.cases) {
  const profile = submenuSelectionProfiles.find(sample => sample.id === id);
  if (!profile) throw new Error(`Unknown submenu selection profile ${id}`);

  for (const move of [false, true]) {
    const target = move ? 'with a pending host change' : 'at the same host';
    const source = move ? retargeted : stationary;
    test(`${id} preserves selection and resolves open submenus ${target}`, async ({ page }) => {
      const query = new URLSearchParams({ fixture: 'submenu-selection-container', sample: id });
      await page.goto('/?' + query);

      const panels = page.locator('.submenu-selection-panel:popover-open');
      const { command, surfaces } = await prepareSubmenuSelection(page, panels, profile);
      try {
        const initialEvents = await readSubmenuSelectionEvents(page);
        await expect.poll(() => readSubmenuSelection(page, surfaces)).toEqual(source.before);
        if (move) {
          await armSubmenuSelection(page, profile.owner);
          await expect.poll(() => readSubmenuSelection(page, surfaces)).toEqual(source.before);
          await expect.poll(() => readSubmenuSelectionEvents(page)).toEqual(initialEvents);
        }

        await performSubmenuSelection(page, command, profile.action);

        await expect.soft.poll(() => readSubmenuSelection(page, surfaces)).toEqual(source.after);
        await expect.poll(() => readSubmenuSelectionEvents(page)).toEqual([
          ...initialEvents, ...expectedEvents(profile, source.events)
        ]);
      }
      finally {
        await disposeSubmenuSurfaces(surfaces);
      }
    });
  }
}
