import '@woodger/antd/styles.css';
import { hydrate, mount } from 'svelte';
import { uniqueBackgroundProfiles } from '../popup/unique-background-driver';
import Fixture from './UniqueBackgroundFixture.svelte';

const params = new URLSearchParams(location.search);
const profile = uniqueBackgroundProfiles.find(name => name === params.get('profile'));
const target = document.getElementById('root');
if (!profile || !target) {
  throw new Error('Missing the shared background profile or fixture root');
}

if (params.has('hydrate')) {
  hydrate(Fixture, { target, props: { profile }, recover: false });
  target.dataset.hydrated = 'true';
}
else {
  mount(Fixture, { target, props: { profile } });
}
