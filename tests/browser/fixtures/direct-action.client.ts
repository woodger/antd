import '@woodger/antd/styles.css';
import { hydrate, mount } from 'svelte';
import { directActionProfiles } from '../popup/direct-action-driver';
import Fixture from './DirectActionFixture.svelte';

const params = new URLSearchParams(location.search);
const profile = directActionProfiles.find(name => name === params.get('profile'));
const target = document.getElementById('root');
if (!profile || !target) {
  throw new Error('Missing the direct action profile or fixture root');
}

if (params.has('hydrate')) {
  hydrate(Fixture, { target, props: { profile }, recover: false });
  target.dataset.hydrated = 'true';
}
else {
  mount(Fixture, { target, props: { profile } });
}
