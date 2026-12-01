import '@woodger/antd/styles.css';
import { hydrate, mount } from 'svelte';
import Fixture from './CascaderAffixFixtures.svelte';
import reference from '../../reference/ant-design-cascader-affix-reference.json'
  with { type: 'json' };

const target = document.getElementById('root');
const query = new URLSearchParams(location.search);
const name = query.get('profile') ?? 'default';
const entries = [...reference.matrix, ...reference.live];
const profile = entries.find(entry => entry.profile.id === name)?.profile;
if (!target || !profile) {
  throw new Error('The Cascader affix fixture requires a root and a known profile');
}
const props = { profile, localized: query.has('localized') };

if (query.has('hydrate')) {
  target.addEventListener('hydrate-cascader-affixes', () => {
    hydrate(Fixture, { target, recover: false, props });
    target.dataset.hydrated = 'true';
  }, { once: true });
  target.dataset.hydrationReady = 'true';
}
else {
  mount(Fixture, { target, props });
}
