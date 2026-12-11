import type { Page } from '@playwright/test';
import reference from '../../reference/ant-design-tabs-more-selection-reference.json' with { type: 'json' };
import registry from '../../porting-registry';
import { expect, test } from '../test';
import { observeTabsMoreSelection, type TabsMoreSelectionProfile } from './tabs-more-selection-driver';

type SelectionTrace = Awaited<ReturnType<typeof observeTabsMoreSelection>>;

test.use({
  viewport: reference.reference.viewport,
  locale: reference.reference.locale,
  timezoneId: reference.reference.timeZone
});

const invalidatingProfiles = [
  { profile: 'widen', updates: ['widen'], next: 'k4' },
  { profile: 'touch-widen', updates: ['widen'], next: 'k4' },
  { profile: 'remove', updates: ['remove'], next: 'k3' },
  { profile: 'reinsert', updates: ['remove', 'restore'], next: 'k2' },
  { profile: 'disable', updates: ['disable'], next: 'k3' },
  { profile: 'reenable', updates: ['disable', 'restore'], next: 'k2' },
  { profile: 'custom-widen', updates: ['widen'], next: 'k4' },
  { profile: 'all-fit', updates: ['fit', 'shrink', 'focus-more'], next: 'k2' }
] as const;

/** Opens the Svelte fixture and uses the same interactions as the pinned React capture. */
async function readNative(page: Page, profile: TabsMoreSelectionProfile) {
  expect(reference.reference).toMatchObject({
    version: registry.upstream.version, revision: registry.upstream.revision, repeat: 2
  });
  const query = profile === 'custom-widen' ? '?custom' : '';
  await page.goto(`/select-components-hydration.html${query}`);
  await page.addScriptTag({ type: 'module', url: '/tabs-more-selection.client.ts' });

  return observeTabsMoreSelection(page, profile);
}

/** A valid activation dispatches a native mouse event before publishing the changed key. */
function nativeActivation(key: string) {
  return [['click', key, 'mouse'], ['change', key]];
}

for (const { profile, updates, next } of invalidatingProfiles) {
  test.describe(profile, () => {
    test.use({ hasTouch: profile === 'touch-widen' });

    test('clears an ineligible More highlight until another navigation key', async ({ page }) => {
      const upstream: SelectionTrace = reference.cases[profile];
      const native = await readNative(page, profile);

      expect(native.initial).toEqual(upstream.initial);
      expect(upstream.confirm.events).toEqual([['click', 'k2', 'keyboard'], ['change', 'k2']]);
      for (const update of updates) {
        const frame = upstream[update];
        // The native header restores focus to the active tab when More disappears.
        const focus = update === 'fit' || update === 'shrink' ? 'Section 0' : 'more';
        expect(native[update], update).toEqual({
          ...frame, focus, highlight: null, dangling: false,
          options: frame.options.map(option => ({ ...option, selected: false }))
        });
      }
      expect(native.confirm).toMatchObject({
        focus: 'more', active: 'Section 0', highlight: null, dangling: false, events: []
      });

      const label = `Section ${next.slice(1)}`;
      expect(native.next).toMatchObject({
        highlight: profile === 'custom-widen' ? null : label, dangling: false, events: []
      });
      expect(native.commit).toMatchObject({ active: label, events: nativeActivation(next) });
    });
  });
}

for (const profile of ['rename', 'reorder'] as const) {
  test(`retains the eligible More highlight after ${profile}`, async ({ page }) => {
    const upstream: SelectionTrace = reference.cases[profile];
    const native = await readNative(page, profile);

    expect(native.initial).toEqual(upstream.initial);
    expect(native[profile]).toEqual(upstream[profile]);
    expect(upstream.confirm.events).toEqual([['click', 'k2', 'keyboard'], ['change', 'k2']]);
    expect(native.confirm).toMatchObject({
      active: upstream.confirm.active, focus: upstream.confirm.focus, events: nativeActivation('k2')
    });
  });
}
