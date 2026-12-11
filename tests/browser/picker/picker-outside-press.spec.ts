import reference from '../../reference/ant-design-picker-outside-press-reference.json'
  with { type: 'json' };
import registry from '../../porting-registry';
import { pauseOutsidePressClock } from '../popup/overlay-outside-press-driver';
import { expect, test } from '../test';
import {
  observePickerOutsidePress, pickerOutsideProfiles, type PickerOutsideProfile
} from './picker-outside-press-driver';

const { viewport, locale, timeZone } = reference.reference;
test.use({ viewport, locale, timezoneId: timeZone, hasTouch: true });

type Frame = Awaited<ReturnType<typeof observePickerOutsidePress>>[number];
type Step = PickerOutsideProfile['steps'][number];
const sourceFrames: Record<string, Frame[]> = reference.cases;

/** Keeps the native focus callbacks on the physical selector and panel. */
function ownedPortalEvents(step: Step | undefined, events: string[]) {
  if (step === 'focus-owned') {
    expect(events).toEqual(['blur', 'focus']);
    return ['blur'];
  }
  if (step === 'restore-owned-focus') {
    expect(events).toEqual(['blur', 'focus']);
    return [];
  }
  if (step === 'move-focus-outside') {
    expect(events).toEqual(['blur', 'close']);
    return ['close'];
  }
  return events;
}

/** Compares visibility and value directly, with native focus and receiver differences. */
function expectedFrames(profile: PickerOutsideProfile) {
  const frames = sourceFrames[profile.id];
  if (profile.peer === 'owned') {
    const nativeEvents: string[] = [];
    return frames.map((frame, index) => {
      const prior = frames[index - 1]?.events.length ?? 0;
      const step = profile.steps[index - 1];
      nativeEvents.push(...ownedPortalEvents(step, frame.events.slice(prior)));
      return { ...frame, events: [...nativeEvents] };
    });
  }

  const peerFocus = profile.peer === 'neighbors' ? 'picker-press-peer'
    : profile.peer === 'picker' ? 'Next month' : undefined;
  if (peerFocus) {
    // The native tooltip and calendar navigation buttons retain the existing focus.
    expect(frames.some(frame => frame.focus === peerFocus)).toBe(true);
    return frames.map(frame => frame.focus === peerFocus ? { ...frame, focus: '' } : frame);
  }

  return frames;
}

for (const profile of pickerOutsideProfiles) {
  test(`picker outside press for ${profile.id}`, async ({ page }) => {
    expect(reference.reference).toMatchObject({
      version: registry.upstream.version, revision: registry.upstream.revision, repeat: 2
    });
    await page.goto(`/select-components-hydration.html?profile=${profile.id}`);
    await pauseOutsidePressClock(page);
    await page.addScriptTag({ type: 'module', url: '/picker-outside-press.client.ts' });

    expect(await observePickerOutsidePress(page, profile)).toEqual(expectedFrames(profile));
  });
}
