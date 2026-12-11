import reference from '../reference/ant-design-virtual-key-scroll-reference.json'
  with { type: 'json' };
import registry from '../porting-registry';
import { expect, test } from './test';
import {
  observeVirtualKeyScroll, virtualKeyScrollProfiles, virtualKeyScrollStart
} from './virtual-key-scroll-driver';

const { viewport, locale, timeZone } = reference.reference;
test.use({ viewport, locale, timezoneId: timeZone });
const cases = new Map(Object.entries(reference.cases));

for (const profile of virtualKeyScrollProfiles) {
  test(`Virtual scroll follows the current rows for ${profile.id}`, async ({ page }) => {
    expect(reference.reference).toMatchObject({
      version: registry.upstream.version, revision: registry.upstream.revision, repeat: 2
    });
    const sample = cases.get(profile.id);
    if (!sample) {
      throw new Error(`Missing virtual scroll profile ${profile.id}`);
    }

    await page.goto(`/select-components-hydration.html?profile=${profile.id}`);
    await page.addScriptTag({ type: 'module', url: '/virtual-key-scroll.client.ts' });
    const actual = await observeVirtualKeyScroll(page, profile);
    expect(sample.live.before.top).toBe(virtualKeyScrollStart);
    expect(actual.before).toEqual(sample.live.before);

    if (profile.index !== undefined) {
      expect(sample.live.after.visible).toBe(true);
      expect(actual.after).toEqual(sample.live.after);
      return;
    }

    expect(sample.live.after).toMatchObject({ gap: null, visible: false });
    if (profile.change === 'remove') {
      expect(sample.live.after.top).toBeGreaterThan(sample.live.before.top);
      expect(actual.after).toEqual(sample.live.before);
      return;
    }

    if (!('ready' in sample)) {
      throw new Error(`Missing virtual scroll counterpart ${profile.id}`);
    }
    const expected = sample.ready.after;
    expect(expected.visible).toBe(true);
    if (profile.component === 'table') {
      // An offscreen Table row's cached height can differ between the two DOM structures.
      expect(actual.after).toMatchObject({ gap: expected.gap, visible: expected.visible });
    }
    else {
      expect(actual.after).toEqual(expected);
    }
  });
}
