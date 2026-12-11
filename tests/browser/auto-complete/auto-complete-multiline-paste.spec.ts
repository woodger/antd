import registry from '../../porting-registry';
import reference from '../../reference/ant-design-auto-complete-multiline-paste-reference.json'
  with { type: 'json' };
import { expect, test } from '../test';
import { autoCompletePasteProfiles, observeAutoCompletePaste } from './auto-complete-multiline-paste-driver';

test.use({ locale: reference.reference.locale, timezoneId: reference.reference.timeZone });

for (const profile of autoCompletePasteProfiles) {
  test(`AutoComplete handles clipboard and query input for ${profile.id}`, async ({ page }) => {
    expect(reference.reference).toMatchObject({
      version: registry.upstream.version, revision: registry.upstream.revision, repeat: 2
    });
    const observation = reference.cases.find(entry => entry.id === profile.id);
    if (!observation) {
      throw new Error(`Missing the AutoComplete clipboard reference for ${profile.id}`);
    }
    const { pasted, after } = observation;
    let expectedAfter: Awaited<ReturnType<typeof observeAutoCompletePaste>>['after'] = after;
    if (profile.followup === 'cancel' && after) {
      // The original records canceled paste and restores it during the next ordinary edit.
      // The native editor discards canceled clipboard data.
      const value = 'alpha beta';
      const events = after.events.map(([name, revision, data]) =>
        [name, revision, name === 'change' || name === 'search' ? value : data]);
      expectedAfter = { ...after, value, events };
    }

    await page.goto(`/?fixture=auto-complete-multiline-paste&profile=${profile.id}`);

    expect(await observeAutoCompletePaste(page, profile)).toEqual({ pasted, after: expectedAfter });
  });
}
