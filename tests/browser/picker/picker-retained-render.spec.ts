import reference from '../../reference/ant-design-picker-retained-render-reference.json'
  with { type: 'json' };
import { measureRetainedPickerRender, pickerRetainedRenderCases } from '../picker-retained-render-driver';
import { expect, test } from '../test';

const { locale, timeZone, time, viewport } = reference.reference;
test.use({ viewport, locale, timezoneId: timeZone });

for (const profile of pickerRetainedRenderCases) {
  const capture = reference.cases.find(entry => entry.id === profile.id);
  if (!capture) {
    throw new Error(`Missing published picker measurement for ${profile.id}`);
  }

  test(`Picker retains only the last panel inputs for ${profile.id}`, async ({ page }) => {
    await page.clock.setFixedTime(time);
    await page.goto(`/picker-retained-render.html?case=${profile.id}`);

    const frames = await measureRetainedPickerRender(page);
    const expected = capture.frames.map(frame => {
      if (profile.change !== 'rules' || frame.step !== 'reopened' || !frame.confirmation) {
        return frame;
      }

      // Keep Svelte's confirmation revalidation on reopen when the same selection becomes invalid.
      // The published picker keeps the previous OK state for this selection.
      expect(frame.confirmation.disabled).toBe(false);
      return { ...frame, confirmation: { ...frame.confirmation, disabled: true } };
    });
    expect(frames).toEqual(expected);
  });
}
