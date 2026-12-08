import type { Page } from '@playwright/test';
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

/** Opens the same owner and initial time used by the reference capture. */
async function openProfile(page: Page, profile: string) {
  await page.clock.setFixedTime(fixedTime);
  const query = new URLSearchParams({ fixture: 'picker-editor-submission', profile });
  await page.goto('/?' + query);
}

/** Keeps the established Svelte scalar source and the empty date's formatted text. */
function editorEvent(event: unknown[]) {
  if (event[0] === 'change' && event[1] === null) {
    expect(event[2]).toBeNull();
    return ['change', null, ''];
  }
  if (event[0] !== 'calendar') return event;

  expect(event[3]).toEqual({});
  return ['calendar', event[1], event[2] ?? '', { source: 'date' }];
}

/** Closing from an owner callback completes one Svelte submission and settles its date. */
function expectedFrame(
  profile: PickerEditorSubmissionProfile, before: SubmissionFrame,
  edited: SubmissionFrame, frame: SubmissionFrame
) {
  const events = frame.events.map(editorEvent);
  const restored = profile.edit === 'partial' && frame.field !== edited.field;
  // React retains the old parse error after replacing the raw text with a formatted date.
  if (restored) expect(frame.invalid).toBe(true);
  const state = { ...frame, invalid: restored ? false : frame.invalid, events };
  if (profile.visibility === 'hold' && profile.key === 'Tab' && frame.focused === 'submission-next') {
    // The open native calendar remains in the tab order, so blur stays within the picker.
    const lastKey = events.findLastIndex(event => event[0] === 'key');
    expect(events[lastKey + 1]).toEqual(['open', false]);
    const focusEvents = events.filter((_event, index) => index !== lastKey + 1);
    return { ...state, focused: frame.open ? 'panel' : '', events: focusEvents };
  }
  const synchronousClose = profile.visibility === 'close-on-change'
    || profile.visibility === 'close-on-request' || profile.onClose === 'replace';
  if (!synchronousClose || frame.open) return state;

  // React reenters flushSubmit before the original submission has finished.
  const submissions = events.filter(event => event[0] === 'change');
  expect(submissions).toHaveLength(2);
  const [original, repeated] = submissions;
  expect(repeated).toEqual(original);
  const completed = events.filter(event => event !== repeated);
  if (profile.onClose === 'replace') return { ...state, events: completed };

  completed.push(['calendar', before.value, before.field, { source: 'date' }]);
  return { ...state, field: before.field, events: completed };
}

for (const profile of pickerEditorSubmissions) {
  test(`DatePicker settles the editor for ${profile.id}`, async ({ page }) => {
    const captured = observation.cases.find(item => item.id === profile.id);
    if (!captured) throw new Error(`Missing React capture for ${profile.id}`);

    await openProfile(page, profile.id);

    const actual = await observePickerEditorSubmission(page, profile);
    const { before, frames, sameEditor } = captured;
    const expectedFrames = frames.map(frame => expectedFrame(profile, before, frames[0], frame));
    expect(actual).toEqual({ before, frames: expectedFrames, sameEditor });
  });
}

test('DatePicker preserves the accepted value on Escape from the calendar after erasing the field', async ({ page }) => {
  await openProfile(page, 'erased-enter');
  const editor = page.locator('#submission-input');
  const popup = page.getByRole('dialog');
  await editor.fill('');
  await popup.getByRole('button', { name: 'Choose a month', exact: true }).focus();
  const output = page.locator('#submission-events');
  const beforeEscape = JSON.parse(await output.textContent() ?? '[]') as unknown[][];
  expect(beforeEscape.every(([kind]) => kind === 'key')).toBe(true);

  await page.keyboard.press('Escape');

  await expect(popup).toHaveCount(0);
  await expect(editor).toHaveValue('2024-06-19');
  await expect(editor).toBeFocused();
  await expect(output).toHaveText(JSON.stringify([...beforeEscape, ['open', false]]));
});
