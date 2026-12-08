import { expect, test } from '../test';
import observation from '../../reference/ant-design-picker-editor-submission-reference.json'
  with { type: 'json' };
import {
  observePickerEditorSubmission, pickerEditorSubmissions, type PickerEditorSubmissionProfile
} from './picker-editor-submission-driver';

type SubmissionFrame = (typeof observation.cases)[number]['frames'][number];
const { viewport, locale, timeZone: timezoneId, time } = observation.reference;
const fixedTime = new Date(time);
test.use({ viewport, locale, timezoneId, reducedMotion: 'reduce' });

/** Keeps the established Svelte scalar source and the empty date's formatted text. */
function calendarEvent(event: unknown[]) {
  if (event[0] !== 'calendar') return event;

  expect(event[3]).toEqual({});
  return ['calendar', event[1], event[2] ?? '', { source: 'date' }];
}

/** Closing from an owner callback completes one Svelte submission and settles its date. */
function expectedFrame(
  profile: PickerEditorSubmissionProfile, before: SubmissionFrame, frame: SubmissionFrame
) {
  const events = frame.events.map(calendarEvent);
  const synchronousClose = profile.visibility === 'close-on-change'
    || profile.visibility === 'close-on-request' || profile.onClose === 'replace';
  if (!synchronousClose || frame.open) return { ...frame, events };

  // React reenters flushSubmit before the original submission has finished.
  const submissions = events.filter(event => event[0] === 'change');
  expect(submissions).toHaveLength(2);
  const [original, repeated] = submissions;
  expect(repeated).toEqual(original);
  const completed = events.filter(event => event !== repeated);
  if (profile.onClose === 'replace') return { ...frame, events: completed };

  completed.push(['calendar', before.value, before.field, { source: 'date' }]);
  return { ...frame, field: before.field, events: completed };
}

for (const profile of pickerEditorSubmissions) {
  test(`DatePicker settles a keyboard submission for ${profile.id}`, async ({ page }) => {
    const captured = observation.cases.find(item => item.id === profile.id);
    if (!captured) throw new Error(`Missing React capture for ${profile.id}`);

    await page.clock.setFixedTime(fixedTime);
    const query = new URLSearchParams({ fixture: 'picker-editor-submission', profile: profile.id });
    await page.goto('/?' + query);

    const actual = await observePickerEditorSubmission(page, profile);
    const { before, frames, sameEditor } = captured;
    const expectedFrames = frames.map(frame => expectedFrame(profile, before, frame));
    expect(actual).toEqual({ before, frames: expectedFrames, sameEditor });
  });
}
