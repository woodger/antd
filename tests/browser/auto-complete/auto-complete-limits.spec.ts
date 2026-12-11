import registry from '../../porting-registry';
import reference from '../../reference/ant-design-auto-complete-limits-reference.json'
  with { type: 'json' };
import { expect, test } from '../test';
import { observeAutoCompleteLimits } from './auto-complete-limits-driver';

test.use({ locale: reference.reference.locale, timezoneId: reference.reference.timeZone });

for (const { profile, warnings: _warnings, ...expected } of reference.cases) {
  test(`AutoComplete keeps a single editable value with ${profile} limits`, async ({ page }) => {
    expect(reference.reference).toMatchObject({
      version: registry.upstream.version, revision: registry.upstream.revision, repeat: 2
    });
    await page.goto(`/?fixture=auto-complete-limits&profile=${profile}`);

    expect(await observeAutoCompleteLimits(page)).toEqual(expected);
  });
}
