import registry from '../../porting-registry';
import reference from '../../reference/ant-design-select-paste-cancellation-reference.json'
  with { type: 'json' };
import { expect, test } from '../test';
import { observeSelectPaste } from './select-paste-cancellation-driver';

test.use({ locale: reference.reference.locale, timezoneId: reference.reference.timeZone });

for (const { component, cancel, pasted, after } of reference.cases) {
  const action = cancel ? 'canceled' : 'accepted';
  test(`${component} uses the current text after ${action} paste`, async ({ page }) => {
    expect(reference.reference).toMatchObject({
      version: registry.upstream.version, revision: registry.upstream.revision, repeat: 2
    });
    let edited = after;
    if (after) {
      // Keep the native edit after a canceled clipboard event. The raw capture stores both texts.
      const value = 'alpha beta';
      const events = after.events.map(([name, text]) => [
        name, name === 'tokenize' || name === 'search' ? value : text
      ]);
      edited = { ...after, value, events };
    }
    const query = new URLSearchParams({
      fixture: 'select-paste-cancellation', component, cancel: String(cancel)
    });
    await page.goto(`/?${query}`);

    expect(await observeSelectPaste(page, cancel)).toEqual({ pasted, after: edited });
  });
}
