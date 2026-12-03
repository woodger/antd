import observation from '../../reference/ant-design-picker-close-scroll-observation.json' with { type: 'json' };
import { expect, test } from '../test';
import { observePickerCloseScroll, pickerCloseScrollProfiles } from './picker-close-scroll-driver';

test.use({ viewport: observation.reference.viewport, locale: observation.reference.locale,
  timezoneId: observation.reference.timezoneId });

for (const profile of pickerCloseScrollProfiles) {
  const { kind, endpoint, gesture } = profile;
  test(`Picker handles ${gesture} clock closure for ${kind}/${endpoint}`, async ({ page }) => {
    const source = observation.runs[0].find(sample => sample.profile.kind === kind
      && sample.profile.endpoint === endpoint && sample.profile.gesture === gesture);
    if (!source) throw new Error('Missing the source picker scroll observation');
    const leaving = gesture !== 'same-task';
    const query = new URLSearchParams({ fixture: 'picker-reopen-scroll', kind,
      leave: String(leaving), scroll: String(leaving) });
    await page.goto('/?' + query);

    const actual = await observePickerCloseScroll(page, profile);

    const { first, moved, closing, settled, reopened } = source;
    expect(actual.first).toEqual(first);
    expect(actual.moved).toBe(moved);
    expect(actual.closing).toEqual(closing);
    if (!leaving) {
      expect(actual.settled).toEqual(settled);
      expect(actual.reopened).toEqual(reopened);
      return;
    }

    const reopenedView = { ...first, top: moved, events: [...first.events, ['open', true]] };
    expect(actual.settled).toEqual(gesture === 'leave' ? closing : reopenedView);
    expect(actual.reopened).toEqual(reopenedView);
    expect(actual.samePosition).toEqual(reopenedView);

    // Capture the events from the new gesture after the stale React callbacks.
    const { samePosition, newScroll } = source;
    if (!samePosition || !newScroll) throw new Error('Missing the new scroll observation');
    expect(actual.newScroll).toEqual({
      ...newScroll,
      events: [...reopenedView.events, ...newScroll.events.slice(samePosition.events.length)]
    });
  });
}
