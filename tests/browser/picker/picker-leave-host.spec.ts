import observation from '../../reference/ant-design-picker-leave-host-observation.json'
  with { type: 'json' };
import { expect, test } from '../test';
import {
  observePickerLeaveHost, pickerLeaveHostCss, pickerLeaveHostProfiles
} from './picker-leave-host-driver';
import { installTreeSelectMotionClock } from '../tree-select-motion-metrics';

test.use({
  viewport: observation.reference.viewport,
  locale: observation.reference.locale,
  timezoneId: observation.reference.timeZone
});

for (const sample of observation.cases) {
  const profile = pickerLeaveHostProfiles.find(candidate => candidate.id === sample.id);
  if (!profile) throw new Error('Unknown picker leave profile ' + sample.id);

  test(sample.id + ' matches the source panel lifetime while changing containers', async ({ page }) => {
    await page.addInitScript(installTreeSelectMotionClock);
    const query = new URLSearchParams({ fixture: 'picker-leave-host', profile: sample.id });
    await page.goto('/?' + query);
    await page.addStyleTag({ content: pickerLeaveHostCss });

    const current = await observePickerLeaveHost(page, profile);
    expect(current).toEqual(sample);
  });
}
