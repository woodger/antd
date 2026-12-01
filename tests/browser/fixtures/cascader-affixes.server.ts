import { render } from 'svelte/server';
import Fixture from './CascaderAffixFixtures.svelte';
import reference from '../../reference/ant-design-cascader-affix-reference.json'
  with { type: 'json' };

/** Returns the server markup for an initially open Cascader and its authored affix. */
export function renderCascaderAffixes() {
  const profile = reference.matrix.find(entry => entry.profile.id === 'initial-open')?.profile;
  if (!profile) {
    throw new Error('Missing the initially open Cascader reference');
  }
  return render(Fixture, { props: { profile } });
}
