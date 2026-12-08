import { expect, test } from '../test';
import observation from '../../reference/ant-design-picker-format-draft-reference.json'
  with { type: 'json' };
import { observePickerFormatDraft, pickerFormatDraftProfiles } from './picker-format-draft-driver';

const { viewport, locale, timeZone: timezoneId, time } = observation.reference;
const fixedTime = new Date(time);
test.use({ viewport, locale, timezoneId, reducedMotion: 'reduce' });

for (const profile of pickerFormatDraftProfiles) {
  test(`Picker displays an edited alternate format for ${profile.id}`, async ({ page }) => {
    const captured = observation.cases.find(item => item.id === profile.id);
    if (!captured) throw new Error(`Missing React capture for ${profile.id}`);

    await page.clock.setFixedTime(fixedTime);
    const query = new URLSearchParams({ fixture: 'picker-format-draft', profile: profile.id });
    await page.goto('/?' + query);

    const actual = await observePickerFormatDraft(page, profile);
    const { initial, frames, sameEditor } = captured;
    const scalarDate = ['date', 'datetime', 'generated', 'date-time-mode'].includes(profile.kind);
    const expectedFrames = frames.map(frame => ({
      ...frame,
      events: frame.events.map(event => {
        if (scalarDate && event[0] === 'calendar') {
          expect(event[3]).toEqual({});
          // The Svelte DatePicker callback also identifies the calendar source.
          const source = profile.kind === 'date-time-mode' ? 'time' : 'date';
          return [...event.slice(0, 3), { source }];
        }
        return event;
      })
    }));

    expect(actual).toEqual({ initial, frames: expectedFrames, sameEditor });
  });
}
