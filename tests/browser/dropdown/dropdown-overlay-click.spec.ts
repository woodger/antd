import { expect, test } from '../test';
import reference from '../fixtures/ant-design-dropdown-overlay-click-reference.json'
  with { type: 'json' };
import { observeOverlayClicks, overlayClickProfiles } from './dropdown-overlay-click-driver';

test.use({
  viewport: reference.reference.viewport,
  locale: reference.reference.locale,
  timezoneId: reference.reference.timeZone,
  reducedMotion: 'reduce'
});

for (const profile of overlayClickProfiles) {
  test(`Dropdown reports the overlay click order for ${profile}`, async ({ page }) => {
    await page.goto(`/select-components-hydration.html?profile=${profile}`);
    await page.addScriptTag({ type: 'module', url: '/dropdown-overlay-click.client.ts' });

    const frames = await observeOverlayClicks(page, profile);
    const source = profile.startsWith('portaled-') ? profile.slice('portaled-'.length) : 'select';
    const expected = reference.cases[profile].map(frame => ({
      ...frame,
      // The native MouseEvent keeps the currentTarget of the surface where it bubbled.
      events: frame.events.map(event => event[0] === 'overlay' && event[3] === false
        ? [event[0], event[1], source, true, ...event.slice(4)]
        : event)
    }));
    expect(frames).toEqual(expected);
  });
}

test('Dropdown keeps normal Svelte click delegation in the external portal container', async ({ page }) => {
  await page.goto('/select-components-hydration.html?profile=portaled-select&outside-mount');
  await page.addScriptTag({ type: 'module', url: '/dropdown-overlay-click.client.ts' });

  const frames = await observeOverlayClicks(page, 'portaled-select');
  expect(frames.at(-1)?.events).toEqual([
    ['select', 'a'],
    ['overlay', 'initial', 'select', true, false, true, true],
    ['native-host', 'overlay-click-native-host']
  ]);
});
