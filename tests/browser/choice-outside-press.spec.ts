import reference from '../reference/ant-design-choice-outside-press-reference.json'
  with { type: 'json' };
import registry from '../porting-registry';
import { pauseOutsidePressClock } from './popup/overlay-outside-press-driver';
import { choiceOutsideProfiles, observeChoiceOutsidePress, type ChoiceOutsideProfile }
  from './choice-outside-press-driver';
import { expect, test } from './test';

const { viewport, locale, timeZone } = reference.reference;
test.use({ viewport, locale, timezoneId: timeZone, hasTouch: true });

type ChoiceFrames = Awaited<ReturnType<typeof observeChoiceOutsidePress>>;
const sourceFrames: Record<string, ChoiceFrames> = reference.cases;

/** Applies the established native focus rules to the independently recorded React requests. */
function expectedFrames(profile: ChoiceOutsideProfile) {
  const frames = sourceFrames[profile.id];
  if (profile.id === 'select-range-focus') {
    const [, focused, canceled, tapped] = frames;
    expect(canceled).toEqual(focused);
    expect(tapped).toMatchObject({ focus: 'Last', events: ['blur', 'close'] });
    // The installed range shifts native focus on pointerdown, independently of outside dismissal.
    const events = ['close', 'blur'];
    return [frames[0], focused, { ...canceled, focus: 'First', events }, { ...tapped, events }];
  }

  const focusable = profile.steps.indexOf('focusable') + 1;
  const nativeEditor = !profile.editor
    && (profile.family === 'select' || profile.family === 'auto-complete');
  if (nativeEditor && focusable > 0) {
    const { events } = frames[focusable];
    expect(events.slice(-2)).toEqual(['blur', 'close']);
    // These default editors publish the ordinary native close before forwarding blur.
    return frames.map((frame, index) => index === focusable
      ? { ...frame, events: [...events.slice(0, -2), 'close', 'blur'] } : frame);
  }
  if (profile.peer === 'tooltip' || profile.owned) {
    expect(frames.some(frame => frame.focus === 'choice-outside-peer')).toBe(true);
    return frames.map(frame => frame.focus === 'choice-outside-peer'
      ? { ...frame, focus: '' } : frame);
  }

  return frames;
}

for (const profile of choiceOutsideProfiles) {
  test(`choice outside press for ${profile.id}`, async ({ page }) => {
    expect(reference.reference).toMatchObject({
      version: registry.upstream.version, revision: registry.upstream.revision, repeat: 2
    });
    await page.goto(`/select-components-hydration.html?profile=${profile.id}`);
    await pauseOutsidePressClock(page);
    await page.addScriptTag({ type: 'module', url: '/choice-outside-press.client.ts' });

    expect(await observeChoiceOutsidePress(page, profile)).toEqual(expectedFrames(profile));
  });
}
