import { expect, test } from '../test';
import observation from '../../reference/ant-design-picker-typed-draft-reference.json'
  with { type: 'json' };
import { observePickerTypedDraft, pickerTypedDraftProfiles } from './picker-typed-draft-driver';

const { viewport, locale, timeZone: timezoneId, time } = observation.reference;
const fixedTime = new Date(time);
test.use({ viewport, locale, timezoneId, reducedMotion: 'reduce' });

for (const profile of pickerTypedDraftProfiles) {
  test(`Picker reports and dismisses a typed draft for ${profile.id}`, async ({ page }) => {
    const captured = observation.cases.find(item => item.id === profile.id);
    if (!captured) throw new Error(`Missing React capture for ${profile.id}`);

    await page.clock.setFixedTime(fixedTime);
    const query = new URLSearchParams({ fixture: 'picker-typed-draft', profile: profile.id });
    await page.goto('/?' + query);

    const actual = await observePickerTypedDraft(page, profile);
    const { initial, frames, sameEditor } = captured;
    const expectedFrames = frames.map(frame => ({
      ...frame,
      events: frame.events.map(event => {
        if (profile.editor === 'single' && event[0] === 'calendar') {
          expect(event[3]).toEqual({});
          // The published Svelte scalar event identifies the calendar source.
          return [...event.slice(0, 3), { source: 'date' }];
        }
        return event;
      })
    }));

    expect(actual).toEqual({ initial, frames: expectedFrames, sameEditor });
  });
}
