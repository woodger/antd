import observation from '../../reference/ant-design-select-activation-container-observation.json'
  with { type: 'json' };
import {
  activationEventCount, activationProfiles, armActivation, performActivation, prepareActivation,
  readActivation, settleActivation
} from '../select-activation-container';
import { expect, test } from '../test';

test.use({
  viewport: observation.reference.viewport,
  locale: observation.reference.locale,
  timezoneId: observation.reference.timeZone,
  reducedMotion: 'reduce'
});

for (const { id, stationary, retargeted } of observation.cases) {
  for (const move of [false, true]) {
    test(`${id} activation ${move ? 'with a destination change' : 'with its current host'}`, async ({ page }) => {
      const profile = activationProfiles.find(item => item.id === id);
      if (!profile) throw new Error(`Missing keyboard activation profile ${id}`);
      const query = new URLSearchParams({ fixture: 'select-activation-container', sample: id });
      await page.goto('/?' + query);

      const editor = page.getByRole('combobox');
      const panel = page.locator('.activation-container-panel:popover-open');
      await prepareActivation(page, panel, profile);
      const nodes = { panel: await panel.elementHandle(), editor: await editor.elementHandle() };
      try {
        const count = await activationEventCount(page);
        const source = move ? retargeted : stationary;
        await expect.poll(() => readActivation(panel, nodes, count)).toEqual(source.before);

        await armActivation(page, move, profile);
        await settleActivation(page);
        await expect.poll(() => readActivation(panel, nodes, count)).toEqual(source.before);

        await performActivation(page, panel, profile);

        // У прежнего хоста React показывает результат жеста без повторного монтажа списка.
        const expected = { ...stationary.after, host: source.after.host };
        await expect(panel).toHaveCount(1);
        await expect.poll(() => readActivation(panel, nodes, count)).toEqual(expected);
        if (move && profile.target === 'replaced') {
          await expect(page.locator('#activation-host-one')).toHaveCount(0);
        }
      }
      finally {
        await nodes.panel.dispose();
        await nodes.editor.dispose();
      }

      await editor.press('Escape');
      await expect(panel).toHaveCount(0);
      await expect(editor).toBeFocused();
    });
  }
}
