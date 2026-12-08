import { expect, test } from '../test';
import observation from '../../reference/ant-design-picker-range-editor-actions-reference.json'
  with { type: 'json' };
import {
  observePickerRangeEditor, pickerRangeEditorProfiles, type PickerRangeEditorProfile
} from './picker-range-editor-actions-driver';

type RangeEditorFrame = (typeof observation.cases)[number]['frames'][number];
const { viewport, locale, timeZone: timezoneId, time } = observation.reference;
const fixedTime = new Date(time);
test.use({ viewport, locale, timezoneId, reducedMotion: 'reduce' });

/** Clears a parse error only after the field no longer displays the unfinished text. */
function restoredEditorValidation(profile: PickerRangeEditorProfile, frames: RangeEditorFrame[]) {
  const edit = profile.actions.findIndex(action => action[0] === 'edit' && action[2] === 'unfinished');
  if (edit < 0 || profile.preserve) return frames;

  const field = profile.actions[edit][1] === 'start' ? 0 : 1;
  const edited = frames[edit + 1];
  return frames.map((frame, step) => {
    if (step <= edit + 1 || frame.fields[field] === edited.fields[field] || !frame.invalid[field]) {
      return frame;
    }

    // React still reports the parse error of the text that was replaced during blur.
    const invalid = [...frame.invalid];
    invalid[field] = false;
    return { ...frame, invalid };
  });
}

for (const profile of pickerRangeEditorProfiles) {
  test(`Picker confirms range editor drafts for ${profile.id}`, async ({ page }) => {
    const captured = observation.cases.find(item => item.id === profile.id);
    if (!captured) throw new Error(`Missing React capture for ${profile.id}`);

    await page.clock.setFixedTime(fixedTime);
    const query = new URLSearchParams({ fixture: 'picker-range-editor-actions', profile: profile.id });
    await page.goto('/?' + query);

    const actual = await observePickerRangeEditor(page, profile);

    expect(actual).toEqual({
      frames: restoredEditorValidation(profile, captured.frames), connected: captured.connected
    });
  });
}
