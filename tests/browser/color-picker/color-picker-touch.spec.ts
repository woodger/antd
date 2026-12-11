import reference from '../../reference/ant-design-color-picker-touch-reference.json'
  with { type: 'json' };
import registry from '../../porting-registry';
import { pauseColorPickerClock } from '../color-picker-popover-metrics';
import { expect, test } from '../test';
import { colorPickerTouchProfiles, observeColorPickerTouch } from './color-picker-touch-driver';

const { viewport, locale, timeZone } = reference.reference;
test.use({ viewport, locale, timezoneId: timeZone, hasTouch: true });

for (const profile of colorPickerTouchProfiles) {
  test(`${profile.id} uses the configured ColorPicker action`, async ({ page }) => {
    expect(reference.reference).toMatchObject({
      version: registry.upstream.version,
      revision: registry.upstream.revision,
      repeat: 2
    });
    await page.goto(`/select-components-hydration.html?profile=${profile.id}`);
    await pauseColorPickerClock(page);
    await page.addScriptTag({ type: 'module', url: '/color-picker-touch.client.ts' });

    const frames = await observeColorPickerTouch(page, profile);
    const expected = reference.cases[profile.id];
    if (profile.id === 'hover-native-button') {
      // The native button receives focus on a tap. React's default trigger leaves it on the body.
      const focus = ['body', 'trigger', 'trigger', 'outside'];
      expect(frames).toEqual(expected.map((frame, index) => ({ ...frame, focus: focus[index] })));
      return;
    }
    if (profile.id === 'hover-zero-delay' || profile.id === 'hover-real-mouse') {
      const last = expected.at(-1);
      expect(last).toMatchObject({ visible: false, requests: [true, false] });

      // Zero delay keeps one toggle per tap. A physical mouse still opens the hover trigger.
      const requests = profile.id === 'hover-zero-delay' ? [true] : [true, false, true];
      expect(frames).toEqual([...expected.slice(0, -1), { ...last, visible: true, requests }]);
      return;
    }

    expect(frames).toEqual(expected);
  });
}
