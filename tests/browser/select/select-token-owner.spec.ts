import reference from '../../reference/ant-design-select-token-owner-reference.json'
  with { type: 'json' };
import { expect, test } from '../test';
import { observeSelectTokenOwner, selectTokenOwnerProfiles } from './select-token-owner-driver';

// Removing a focused native input emits connected blur and can close the popup immediately.
const nativeRemovalEvents = {
  'remove-query': [
    ['tokenize', 0, 'query'], ['blur', 0], ['search', 0, 'query'], ['open', 0, true]
  ],
  'remove-options': [
    ['tokenize', 0, 'draft'], ['search', 0, 'draft'], ['open', 0, true],
    ['tokenize', 0, 'Beta,Gamma'], ['open', 0, false], ['blur', 0],
    ['change', 0, ['a', 'b', 'c'], [0, 0, 0]],
    ['select', 0, 'a', 0], ['select', 0, 'b', 0], ['select', 0, 'c', 0], ['search', 0, '']
  ],
  'remove-tags': [
    ['tokenize', 0, 'draft'], ['search', 0, 'draft'], ['open', 0, true],
    ['tokenize', 0, 'Beta,Gamma'], ['open', 0, false], ['blur', 0],
    ['change', 0, ['a', 'Beta', 'Gamma'], [0, null, null]],
    ['select', 0, 'a', 0], ['select', 0, 'Beta', null], ['select', 0, 'Gamma', null], ['search', 0, '']
  ]
};

for (const profile of selectTokenOwnerProfiles) {
  test(`Select completes token input with its initiating callbacks for ${profile.id}`, async ({ page }) => {
    const query = new URLSearchParams({ fixture: 'select-token-owner', profile: profile.id });
    await page.goto('/?' + query);

    const expected = reference.cases.find(sample => sample.profile.id === profile.id);
    if (!expected) throw new Error(`Missing the React token trace for ${profile.id}`);
    const actual = await observeSelectTokenOwner(page, profile);

    const events = profile.reaction === 'remove' ? nativeRemovalEvents[profile.id] : expected.edit.events;
    expect(actual).toEqual({ edit: { ...expected.edit, events }, next: expected.next });
  });
}
