import observation from '../../reference/ant-design-submenu-disclosure-container-observation.json'
  with { type: 'json' };
import {
  armDisclosureContainer, disclosureContainerProfiles, disposeDisclosureSurfaces,
  performDisclosureAction, prepareDisclosureContainer, readDisclosureContainer, repeatLeafHover
} from './submenu-disclosure-container-driver';
import { expect, test } from '../test';

test.use({
  viewport: observation.reference.viewport,
  locale: observation.reference.locale,
  timezoneId: observation.reference.timeZone,
  reducedMotion: 'reduce'
});

for (const { id, stationary, retargeted } of observation.cases) {
  const profile = disclosureContainerProfiles.find(sample => sample.id === id);
  if (!profile) throw new Error(`Unknown disclosure container profile ${id}`);

  for (const move of [false, true]) {
    const source = move ? retargeted : stationary;
    const target = move ? 'after the host changes' : 'with a stable host';
    test(`${id} resolves submenu panels ${target}`, async ({ page }) => {
      const query = new URLSearchParams({ fixture: 'submenu-disclosure-container', sample: id });
      await page.goto('/?' + query);

      const surfaces = await prepareDisclosureContainer(page, profile);
      try {
        await expect.poll(() => readDisclosureContainer(page, surfaces)).toEqual(source.before);
        if (move) {
          await armDisclosureContainer(page, profile);
          await expect.poll(() => readDisclosureContainer(page, surfaces)).toEqual(source.before);
        }

        await performDisclosureAction(page, profile);

        await expect.poll(() => readDisclosureContainer(page, surfaces)).toEqual(source.after);
        if ('reentry' in source) {
          await repeatLeafHover(page, profile);
          await expect.poll(() => readDisclosureContainer(page, surfaces)).toEqual(source.reentry);
        }
      }
      finally {
        await disposeDisclosureSurfaces(surfaces);
      }
    });
  }
}
