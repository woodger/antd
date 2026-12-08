import { expect, test } from '../test';
import reference from '../fixtures/ant-design-owned-popup-click-reference.json' with { type: 'json' };
import registry from '../../porting-registry';
import { observeOwnedPopupClicks, ownedPopupClickProfiles } from './owned-popup-click-driver';

test.use({
  viewport: reference.reference.viewport,
  locale: reference.reference.locale,
  timezoneId: reference.reference.timeZone,
  reducedMotion: 'reduce'
});

for (const profile of ownedPopupClickProfiles) {
  test(`delegates direct and portaled clicks for ${profile}`, async ({ page }) => {
    expect(reference.reference).toMatchObject({
      version: registry.upstream.version,
      revision: registry.upstream.revision,
      repeat: 2
    });
    await page.goto(`/select-components-hydration.html?profile=${profile}`);
    await page.addScriptTag({ type: 'module', url: '/owned-popup-click.client.ts' });

    const source = reference.cases[profile];
    let expected = source;
    if (profile === 'shared-popconfirm') {
      // React loses the callback in a shared Popconfirm. Svelte keeps its existing owner contract.
      expected = reference.cases.popconfirm.slice(0, source.length);
      expect(source).toEqual(expected.map(frame => ({
        ...frame,
        events: frame.events.filter(event => event[0] === 'content')
      })));
    }

    const native = expected.map(frame => ({
      ...frame,
      // The forwarded MouseEvent retains the physical popup as its currentTarget.
      events: frame.events.map(event => event[0] === 'popup' && !event[4]
        ? [event[0], event[1], event[3], event[3], true, ...event.slice(5)]
        : event)
    }));
    expect(await observeOwnedPopupClicks(page, profile)).toEqual(native);
  });
}
