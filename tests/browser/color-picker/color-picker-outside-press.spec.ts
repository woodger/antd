import reference from '../../reference/ant-design-color-picker-outside-press-reference.json'
  with { type: 'json' };
import registry from '../../porting-registry';
import { pauseColorPickerClock } from '../color-picker-popover-metrics';
import { expect, test } from '../test';
import {
  colorPickerOutsideProfiles, observeColorPickerOutsidePress, type ColorPickerOutsideProfile
} from './color-picker-outside-press-driver';

const { viewport, locale, timeZone } = reference.reference;
test.use({ viewport, locale, timezoneId: timeZone, hasTouch: true });

type Frame = Awaited<ReturnType<typeof observeColorPickerOutsidePress>>[number];
const sourceFrames: Record<string, Frame[]> = reference.cases;

/** Accounts for existing focus retention when a neighboring native popup is pressed. */
function expectedFrames(profile: ColorPickerOutsideProfile) {
  const frames = sourceFrames[profile.id];
  const neighboringFocus = profile.peer === 'neighbors' ? 'color-press-peer'
    : profile.peer === 'calendar' ? 'Next month' : undefined;
  if (!neighboringFocus) return frames;

  expect(frames.some(frame => frame.focus === neighboringFocus)).toBe(true);
  return frames.map(frame => frame.focus === neighboringFocus ? { ...frame, focus: '' } : frame);
}

for (const profile of colorPickerOutsideProfiles) {
  test(`ColorPicker outside press for ${profile.id}`, async ({ page }) => {
    expect(reference.reference).toMatchObject({
      version: registry.upstream.version, revision: registry.upstream.revision, repeat: 2
    });
    await page.goto(`/select-components-hydration.html?profile=${profile.id}`);
    await pauseColorPickerClock(page);
    await page.addScriptTag({ type: 'module', url: '/color-picker-outside-press.client.ts' });

    expect(await observeColorPickerOutsidePress(page, profile)).toEqual(expectedFrames(profile));
  });
}
