import reference from '../../reference/ant-design-picker-current-time-reference.json' with { type: 'json' };
import { expect, test } from '../test';
import {
  observePickerCurrentTime, pickerCurrentTimeNow, pickerCurrentTimeProfiles
} from './picker-current-time-driver';

const { viewport, locale, timeZone } = reference.reference;
test.use({ viewport, locale, timezoneId: timeZone });

type Trace = Awaited<ReturnType<typeof observePickerCurrentTime>>;
const cases: Record<string, Trace> = reference.cases;

/** Preserves the public source of the single DatePicker calendar callback. */
function withDateSource(frame: Trace[number]): Trace[number] {
  const events = frame.events.map(event => event[0] === 'calendar'
    ? [...event.slice(0, 3), { source: 'date' }] : event);
  return { ...frame, events };
}

for (const profile of pickerCurrentTimeProfiles) {
  test(`${profile.id} applies the current time with the active endpoint restrictions`, async ({ page }) => {
    const time = new Date(pickerCurrentTimeNow);
    await page.clock.setFixedTime(time);
    await page.goto(`/?fixture=picker-current-time&profile=${profile.id}`);

    const recorded = cases[profile.id];
    const expected = profile.range ? recorded : recorded.map(withDateSource);
    const actual = await observePickerCurrentTime(page, profile);
    expect(actual).toEqual(expected);
  });
}
