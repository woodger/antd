import reference from '../../reference/ant-design-picker-open-ownership-reference.json'
  with { type: 'json' };
import { expect, test } from '../test';
import {
  observePickerOpenOwnership, pickerOpenOwnershipNow, pickerOpenOwnershipProfiles,
  type PickerOpenOwnershipProfile
} from './picker-open-ownership-driver';

const { viewport, locale, timeZone } = reference.reference;
test.use({ viewport, locale, timezoneId: timeZone });

type Trace = Awaited<ReturnType<typeof observePickerOpenOwnership>>;
type Frame = Trace[number];
const cases: Record<string, Trace> = reference.cases;

/** Accounts for the native multiple editor and the existing picker callback contracts. */
function expectedFrame(profile: PickerOpenOwnershipProfile, frame: Frame): Frame {
  const withSource = !profile.standalone && profile.selection !== 'range';
  const source = profile.mode === 'time' ? 'time' : 'date';
  const events = frame.events.map(event => withSource && event[0] === 'calendar'
    ? [...event.slice(0, 3), { source }] : event);
  const focusedMultipleEditor = profile.selection === 'multiple' && frame.focus === 'other'
    && frame.step !== 'initial';

  if (frame.step === 'released' && profile.confirm === false) {
    // The source sends another close request when it flushes the draft after owner release.
    expect(events.at(-1)).toEqual(['open', false]);
    events.pop();
  }

  return { ...frame, events, focus: focusedMultipleEditor ? 'editor' : frame.focus };
}

for (const profile of pickerOpenOwnershipProfiles) {
  const behavior = profile.closeRequest ? 'keeps preview until the owner closes'
    : 'hands the popup back to local control';
  test(`${profile.id} ${behavior}`, async ({ page }) => {
    const time = new Date(pickerOpenOwnershipNow);
    await page.clock.setFixedTime(time);
    await page.goto(`/?fixture=picker-open-ownership&profile=${profile.id}`);

    const actual = await observePickerOpenOwnership(page, profile);
    expect(actual).toEqual(cases[profile.id].map(frame => expectedFrame(profile, frame)));
  });
}
