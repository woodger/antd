import reference from '../../reference/ant-design-picker-value-ownership-reference.json'
  with { type: 'json' };
import { expect, test } from '../test';
import {
  observePickerValueOwnership, pickerValueOwnershipDates, pickerValueOwnershipNow,
  pickerValueOwnershipProfiles, type PickerValueOwnershipProfile
} from './picker-value-ownership-driver';

const { viewport, locale, timeZone } = reference.reference;
test.use({ viewport, locale, timezoneId: timeZone });

type Trace = Awaited<ReturnType<typeof observePickerValueOwnership>>;
type Frame = Trace[number];
const cases: Record<string, Trace> = reference.cases;

/** Applies the existing Svelte callback and preset rollback contracts to the raw React frame. */
function expectedFrame(profile: PickerValueOwnershipProfile, frame: Frame, controlled: Frame): Frame {
  const source = profile.mode === 'time' ? 'time' : 'date';
  const range = profile.selection === 'range';
  const withSource = !range && !profile.standalone;
  const events = frame.events.map(event => event[0] === 'calendar' && withSource
    ? [...event.slice(0, 3), { source }] : event);

  const restoresAccepted = range || profile.selection === 'single' && profile.mode === 'time';
  if (frame.step !== 'rejected' || !restoresAccepted) {
    return { ...frame, events };
  }

  const accepted = pickerValueOwnershipDates.controlled.map(text => {
    const date = new Date(text + 'Z');
    return date.toISOString();
  });
  const { values } = controlled;
  const rollback = range
    ? ['calendar', accepted, values, { range: 'start' }]
    : ['calendar', accepted[0], values[0], withSource ? { source } : {}];

  return { ...frame, values, events: [...events, rollback] };
}

for (const profile of pickerValueOwnershipProfiles) {
  test(`${profile.id} starts empty after the owner releases value`, async ({ page }) => {
    const now = new Date(pickerValueOwnershipNow);
    await page.clock.setFixedTime(now);
    await page.goto(`/?fixture=picker-value-ownership&profile=${profile.id}`);

    const recorded = cases[profile.id];
    const actual = await observePickerValueOwnership(page);
    expect(actual).toEqual(recorded.map(frame => expectedFrame(profile, frame, recorded[0])));
  });
}
