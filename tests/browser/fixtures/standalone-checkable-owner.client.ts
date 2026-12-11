import '@woodger/antd/styles.css';
import { hydrate, mount } from 'svelte';
import { checkableOwnerProfiles } from '../checkable-owner-driver';
import StandaloneCheckableOwnerFixture from './StandaloneCheckableOwnerFixture.svelte';

const query = new URLSearchParams(location.search);
const profile = checkableOwnerProfiles.find(entry => entry.id === query.get('profile'));
const target = document.getElementById('root');
if (!profile || !target) {
  throw new Error('Missing the standalone checkable profile or its mount target');
}

const props = { profile, refuse: query.has('refuse') };
if (query.has('hydrate')) {
  hydrate(StandaloneCheckableOwnerFixture, { target, props, recover: false });
  target.dataset.hydrated = 'true';
}
else {
  mount(StandaloneCheckableOwnerFixture, { target, props });
}
