import registry from '../../porting-registry';
import reference from '../../reference/ant-design-mentions-query-owner-reference.json'
  with { type: 'json' };
import { expect, test } from '../test';
import { observeMentionsQueryOwner } from './mentions-query-owner-driver';

test.use({ locale: reference.reference.locale, timezoneId: reference.reference.timeZone });

for (const { profile, ...expected } of reference.cases) {
  test(`Mentions keeps the initiating query callbacks for ${profile}`, async ({ page }) => {
    expect(reference.reference).toMatchObject({
      version: registry.upstream.version, revision: registry.upstream.revision, repeat: 2
    });
    await page.goto(`/?fixture=mentions-query-owner&profile=${profile}`);

    expect(await observeMentionsQueryOwner(page)).toEqual(expected);
  });
}
