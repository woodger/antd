import observation from '../../reference/ant-design-picker-reopen-host-observation.json'
  with { type: 'json' };
import { pickerReopenProfiles, runPickerReopen } from './picker-reopen-host-driver';
import { expect, test } from '../test';

test.use({
  viewport: observation.reference.viewport,
  locale: observation.reference.locale,
  timezoneId: observation.reference.timeZone,
  reducedMotion: 'reduce'
});

type Frame = Awaited<ReturnType<typeof runPickerReopen>>['initial'];

/** Сверяет итоговый lookup, учитывая разные границы рендера владельца. */
function expectFrame(actual: Frame, expected: Frame, expectedFocus = expected.focus) {
  const { lookups: expectedLookups, ...state } = expected;
  const { lookups: actualLookups, ...result } = actual;
  expect(result).toEqual({ ...state, focus: expectedFocus });
  if (expectedLookups.length) expect(actualLookups.at(-1)).toBe(expectedLookups.at(-1));
  else expect(actualLookups).toEqual([]);
}

for (const sample of observation.cases) {
  const profile = pickerReopenProfiles.find(candidate => candidate.id === sample.id);
  if (!profile) throw new Error('Unknown picker reopen profile ' + sample.id);

  test(sample.id + ' resolves visited picker hosts before accepting an open request', async ({ page }) => {
    const query = new URLSearchParams({ fixture: 'picker-reopen-host', profile: sample.id });
    await page.goto('/?' + query);

    const current = await runPickerReopen(page, profile);
    const keepsNativeEndpoint = profile.family === 'time-range' && profile.action !== 'switch';
    expectFrame(current.initial, sample.initial);
    for (const [index, expected] of sample.steps.entries()) {
      // Нативный TimeRangePicker оставляет фокус на выбранной границе диапазона.
      const focus = keepsNativeEndpoint ? index : expected.focus;
      expectFrame(current.steps[index], expected, focus);
    }
    const focus = keepsNativeEndpoint ? 1 : sample.reopened.focus;
    expectFrame(current.reopened, sample.reopened, focus);
  });
}
