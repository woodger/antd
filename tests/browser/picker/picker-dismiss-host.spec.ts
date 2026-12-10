import observation from '../../reference/ant-design-picker-dismiss-host-observation.json'
  with { type: 'json' };
import {
  dismissPicker, disposePickerDismissal, markPickerHost, pickerDismissProfiles,
  preparePickerDismissal, readPickerDismissal
} from './picker-dismiss-host-driver';
import { expect, test } from '../test';

test.use({
  viewport: observation.reference.viewport,
  locale: observation.reference.locale,
  timezoneId: observation.reference.timeZone,
  reducedMotion: 'reduce'
});

for (const { id, initial, after, repeated } of observation.cases) {
  const profile = pickerDismissProfiles.find(sample => sample.id === id);
  if (!profile) throw new Error('Unknown picker dismissal profile ' + id);

  test(id + ' follows the picker host and editor through dismissal', async ({ page }) => {
    const query = new URLSearchParams({ fixture: 'picker-dismiss-host', sample: id });
    await page.goto('/?' + query);

    const elements = await preparePickerDismissal(page, profile);
    try {
      await expect.poll(() => readPickerDismissal(page, elements)).toEqual(initial);
      if (profile.host === 'passive') {
        await markPickerHost(page, true);
        await expect.poll(() => readPickerDismissal(page, elements)).toEqual(initial);
      }

      await dismissPicker(page, profile.action);
      // В Svelte нажатие OK сохраняет фокус поля, пока владелец удерживает панель открытой.
      const expectedAfter = profile.action === 'confirm'
        ? { ...after, activeEditor: initial.activeEditor }
        : after;
      await expect.poll(() => readPickerDismissal(page, elements)).toEqual(expectedAfter);
      if (after.panels.some(panel => !panel.same)) {
        expect(await elements.popup.evaluate(node => node.isConnected)).toBe(false);
      }
      if (repeated) {
        if (profile.host === 'passive') {
          await markPickerHost(page, false);
          await expect.poll(() => readPickerDismissal(page, elements)).toEqual(after);
        }
        await dismissPicker(page, profile.action);
        await expect.poll(() => readPickerDismissal(page, elements)).toEqual(repeated);
      }
    }
    finally {
      await disposePickerDismissal(elements);
    }
  });
}
