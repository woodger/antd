import reference from '../../reference/ant-design-tabs-more-confirmation-reference.json'
  with { type: 'json' };
import registry from '../../porting-registry';
import { expect, test } from '../test';
import {
  observeTabsMoreConfirmation, tabsMoreConfirmationProfiles, type TabsMoreConfirmationProfile
} from './tabs-more-confirmation-driver';

const { viewport, locale, timeZone } = reference.reference;
test.use({ viewport, locale, timezoneId: timeZone });

type Frames = Awaited<ReturnType<typeof observeTabsMoreConfirmation>>;
const sourceFrames: Record<string, Frames> = reference.cases;

/** Applies the established native MouseEvent, cancellation, and popup option behavior. */
function expectedFrames(profile: TabsMoreConfirmationProfile) {
  const frames = sourceFrames[profile.id];
  const confirmed = frames.confirmed;
  const events = confirmed.events.map(event => {
    if (event[0] !== 'tab') return event;

    expect(event[2]).toBe(profile.input === 'option-click' ? 'mouse' : 'keyboard');
    return [...event.slice(0, 2), 'mouse', event[3]];
  });

  if (profile.cancel) {
    // Native cancellation keeps the selected tab and suppresses a change request.
    expect(events.map(([type]) => type)).toEqual(['tab', 'change']);
    return { ...frames, confirmed: { ...confirmed, events: events.slice(0, 1) } };
  }
  if (profile.input === 'option-click') {
    // Pointer activation preserves trigger focus on the native popup surface.
    expect(confirmed.focus).toBe('');
    return { ...frames, confirmed: { ...confirmed, focus: 'more', events } };
  }
  if (profile.input === 'option-key') {
    // The focused native option emits a real click, including both popup observers.
    expect(events.map(([type]) => type)).toEqual(['tab', 'change']);
    return { ...frames, confirmed: {
      ...confirmed, events: [...events, ['wrapper', 'option'], ['overlay', 'option']]
    } };
  }
  return { ...frames, confirmed: { ...confirmed, events } };
}

for (const profile of tabsMoreConfirmationProfiles) {
  test(`Tabs More preserves the confirmation event route for ${profile.id}`, async ({ page }) => {
    expect(reference.reference).toMatchObject({
      version: registry.upstream.version, revision: registry.upstream.revision, repeat: 2
    });
    await page.goto(`/select-components-hydration.html?profile=${profile.id}`);
    await page.addScriptTag({ type: 'module', url: '/tabs-more-confirmation.client.ts' });

    expect(await observeTabsMoreConfirmation(page, profile)).toEqual(expectedFrames(profile));
  });
}
