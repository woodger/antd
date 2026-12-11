import reference from '../../reference/ant-design-overlay-outside-press-reference.json'
  with { type: 'json' };
import registry from '../../porting-registry';
import { expect, test } from '../test';
import {
  observeOutsidePress, outsidePressProfiles, pauseOutsidePressClock
} from './overlay-outside-press-driver';

const { viewport, locale, timeZone } = reference.reference;
test.use({ viewport, locale, timezoneId: timeZone, hasTouch: true });

/** Compares the raw trace while checking the existing native empty, shared and focus policies. */
function expectedFrames(id: typeof outsidePressProfiles[number]['id']) {
  const frames = reference.cases[id];
  if (id === 'tooltip-empty' || id === 'tooltip-shared') {
    expect(frames.every(frame => frame.requests.length === 0)).toBe(true);
    const counts = id === 'tooltip-empty' ? [0, 1, 2, 2, 2, 3] : [0, 0, 1, 2, 3, 4, 4, 5];
    return frames.map((frame, index) => ({ ...frame, requests: Array(counts[index]).fill(false) }));
  }
  if (id === 'tooltip-peer' || id === 'popover-peer') {
    expect(frames.map(frame => frame.focus)).toEqual(['', '', 'outside-press-peer', 'outside-press-peer']);
    return frames.map(frame => ({ ...frame, focus: '' }));
  }
  return frames;
}

for (const profile of outsidePressProfiles) {
  test('outside overlay press actions for ' + profile.id, async ({ page }) => {
    expect(reference.reference).toMatchObject({
      version: registry.upstream.version,
      revision: registry.upstream.revision,
      repeat: 2
    });
    await page.goto('/select-components-hydration.html?profile=' + profile.id);
    await pauseOutsidePressClock(page);
    await page.addScriptTag({ type: 'module', url: '/overlay-outside-press.client.ts' });

    expect(await observeOutsidePress(page, profile)).toEqual(expectedFrames(profile.id));
  });
}
