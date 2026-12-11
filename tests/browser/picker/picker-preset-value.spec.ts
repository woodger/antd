import reference from '../../reference/ant-design-picker-preset-value-reference.json'
  with { type: 'json' };
import { expect, test } from '../test';
import {
  observePickerPresetValue, pickerPresetValueNow, pickerPresetValueProfiles
} from './picker-preset-value-driver';

const { viewport, locale, timeZone } = reference.reference;
test.use({ viewport, locale, timezoneId: timeZone });

type Trace = Awaited<ReturnType<typeof observePickerPresetValue>>;
const cases: Record<string, Trace> = reference.cases;

/** The native month cell keeps the active editor focused during a pointer selection. */
function withNativeMonthFocus(frame: Trace[number]): Trace[number] {
  if (frame.open && frame.focused === -1) {
    return { ...frame, focused: 0 };
  }
  return frame;
}

for (const profile of pickerPresetValueProfiles) {
  test(`${profile.id} displays and evaluates lazy presets`, async ({ page }) => {
    const now = new Date(pickerPresetValueNow);
    await page.clock.setFixedTime(now);
    await page.goto(`/?fixture=picker-preset-value&profile=${profile.id}`);

    const recorded = cases[profile.id];
    const expected = profile.mode === 'month' ? recorded.map(withNativeMonthFocus) : recorded;
    const trace = await observePickerPresetValue(page, profile);

    expect(trace).toEqual(expected);
  });
}
