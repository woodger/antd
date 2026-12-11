import '@woodger/antd/styles.css';
import { hydrate, mount } from 'svelte';
import { directDestroyProfiles } from '../popup/direct-destroy-driver';
import Fixture from './DirectDestroyFixture.svelte';

const params = new URLSearchParams(location.search);
const profile = directDestroyProfiles.find(name => name === params.get('profile'));
const target = document.getElementById('root');
if (!profile || !target) {
  throw new Error('Missing the direct disposal profile or fixture root');
}

if (params.has('hydrate')) {
  hydrate(Fixture, { target, props: { profile }, recover: false });
  target.dataset.hydrated = 'true';
}
else {
  mount(Fixture, { target, props: { profile } });
}
