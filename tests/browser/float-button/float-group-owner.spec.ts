import reference from '../../reference/ant-design-float-group-owner.json' with { type: 'json' };
import { expect, test } from '../test';
import { floatGroupOwnerProfiles, observeFloatGroupOwner } from './float-group-owner-driver';

const { viewport, locale, timeZone } = reference.reference;
test.use({ viewport, locale, timezoneId: timeZone, reducedMotion: 'reduce' });

/** CSSMotion interprets undefined as visible. Svelte keeps the list in sync with its trigger. */
function expectedOwner(profile: (typeof floatGroupOwnerProfiles)[number]) {
  if (profile === 'replace-handler' || profile === 'remove-owner') {
    return reference.profiles[profile];
  }

  const source = reference.profiles[profile];
  expect(source.released).toEqual({
    visible: true, trigger: '+', retainedTrigger: true, events: []
  });
  const released = { ...source.released, visible: false };
  if (profile === 'release-initial-open') {
    return { ...source, released };
  }

  const outside = reference.profiles[profile]['outside-after-release'];
  expect(outside).toEqual({
    visible: false, trigger: '+', retainedTrigger: true, events: ['request:false']
  });
  return { ...source, released, 'outside-after-release': { ...outside, events: [] } };
}

for (const profile of floatGroupOwnerProfiles) {
  test(`FloatButtonGroup matches React in ${profile}`, async ({ page }) => {
    await page.goto(`/select-components-hydration.html?profile=${profile}`);
    await page.addScriptTag({ type: 'module', url: '/float-group-owner.client.ts' });

    expect(await observeFloatGroupOwner(page, profile)).toEqual(expectedOwner(profile));
  });
}
