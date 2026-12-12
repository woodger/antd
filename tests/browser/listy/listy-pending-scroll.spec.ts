import reference from '../../reference/ant-design-listy-pending-scroll-reference.json'
  with { type: 'json' };
import registry from '../../porting-registry';
import { expect, test } from '../test';
import {
  listyPendingProfiles, listyPendingStart, observeListyPendingScroll
} from './listy-pending-scroll-driver';

const { viewport, locale, timeZone } = reference.reference;
test.use({ viewport, locale, timezoneId: timeZone });
const cases = new Map(Object.entries(reference.cases));

/** Uses the ready-data counterpart of the recorded upstream stale-index or sticky-offset defect. */
function expectedTrace(id: string) {
  const sample = cases.get(id);
  if (!sample) {
    throw new Error(`Missing React Listy scroll profile ${id}`);
  }

  expect(sample.live.before.top).toBe(listyPendingStart);
  if (id === 'latest') {
    expect(sample.live.after.visible).toBe(true);
    return sample.live;
  }

  expect(sample.live.after.visible).toBe(false);
  if (id === 'remove') {
    expect(sample.live.after.top).toBeGreaterThan(sample.live.before.top);
    return { before: sample.live.before, after: sample.live.before };
  }

  if (!('ready' in sample)) {
    throw new Error(`Missing ready-data Listy reference ${id}`);
  }
  expect(sample.ready.after.visible).toBe(true);
  return { before: sample.live.before, after: sample.ready.after };
}

for (const profile of listyPendingProfiles) {
  test(`Listy resolves the current scroll target for ${profile.id}`, async ({ page }) => {
    expect(reference.reference).toMatchObject({
      version: registry.upstream.version, revision: registry.upstream.revision, repeat: 2
    });
    await page.goto(`/select-components-hydration.html?profile=${profile.id}`);
    await page.addScriptTag({ type: 'module', url: '/listy-pending-scroll.client.ts' });

    expect(await observeListyPendingScroll(page, profile)).toEqual(expectedTrace(profile.id));
  });
}
