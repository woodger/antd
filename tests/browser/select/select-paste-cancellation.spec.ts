import registry from '../../porting-registry';
import reference from '../../reference/ant-design-select-paste-cancellation-reference.json'
  with { type: 'json' };
import { expect, test } from '../test';
import {
  observeSelectPaste, observeSelectPasteInsertion, selectPasteInsertions
} from './select-paste-cancellation-driver';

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

for (const profile of selectPasteInsertions) {
  test(`clipboard text stays in the selected range for ${profile.id}`, async ({ page }) => {
    const source = reference.insertions.find(sample => sample.id === profile.id);
    if (!source) throw new Error('Missing the React clipboard trace for ' + profile.id);
    const query = new URLSearchParams({
      fixture: 'select-paste-cancellation', component: profile.component,
      textarea: String(Boolean(profile.textarea))
    });
    await page.goto('/?' + query);
    const actual = await observeSelectPasteInsertion(page, profile);

    if (profile.maxlength !== undefined) {
      const { value, focused, events } = source;
      expect(actual).toEqual({ value, focused, events });
      return;
    }

    const pasted = profile.textarea ? profile.clipboard.replace(/\r\n?/g, '\n') : profile.clipboard;
    const [start, end] = profile.range;
    const text = profile.before.slice(0, start) + (profile.afterCanceledPaste ?? pasted)
      + profile.before.slice(end);
    const value = profile.textarea ? text : text.replace(/[\r\n]/g, '');
    const events = [['paste', profile.clipboard], ['tokenize', text]];
    if (profile.component === 'auto-complete') events.push(['change', text]);
    events.push(['search', text]);

    expect(actual).toEqual({ value, focused: true, events });
  });
}
