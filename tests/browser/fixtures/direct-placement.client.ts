import '@woodger/antd/styles.css';
import { mount, hydrate } from 'svelte';
import { directPlacementProfiles } from '../popup/direct-placement-driver';
import Fixture from './DirectPlacementFixture.svelte';

const params = new URLSearchParams(location.search);
const profile = directPlacementProfiles.find(name => name === params.get('profile'));
const target = document.getElementById('root');
if (!profile || !target) {
  throw new Error('Missing the direct placement profile or fixture root');
}

if (params.has('hydrate')) {
  hydrate(Fixture, { target, props: { profile }, recover: false });
  target.dataset.hydrated = 'true';
}
else {
  mount(Fixture, { target, props: { profile } });
}
