import registry from '../../porting-registry';
import reference from '../../reference/ant-design-anchor-navigation-owner-reference.json'
  with { type: 'json' };
import { expect, test } from '../test';
import { anchorNavigationProfiles, observeAnchorNavigationOwner } from './anchor-navigation-owner-driver';

test.use({ locale: reference.reference.locale, timezoneId: reference.reference.timeZone });

for (const update of anchorNavigationProfiles) {
  test(`Anchor keeps the initiating link's navigation during an owner update (${update})`, async ({ page }) => {
    expect(reference.reference).toMatchObject({
      version: registry.upstream.version, revision: registry.upstream.revision, repeat: 2
    });
    const sample = reference.cases.find(entry => entry.update === update);
    if (!sample) {
      throw new Error(`Missing the Anchor navigation reference for ${update}`);
    }
    const { first, second } = sample;
    const expected = update === 'remove'
      // Anchor stops scroll work on unmount. The original history request still completes.
      ? { first: { ...first, scroll: 0, events: first.events.slice(0, 1) }, second }
      : { first, second };
    await page.goto(`/?fixture=anchor-navigation-owner&update=${update}`);

    expect(await observeAnchorNavigationOwner(page, update)).toEqual(expected);
  });
}
