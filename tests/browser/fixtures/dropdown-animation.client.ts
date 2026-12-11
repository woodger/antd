import '@woodger/antd/styles.css';
import { hydrate, mount } from 'svelte';
import { dropdownAnimationProfiles } from '../dropdown/dropdown-animation-driver';
import Fixture from './DropdownAnimationFixture.svelte';

const params = new URLSearchParams(location.search);
const profile = dropdownAnimationProfiles.find(name => name === params.get('profile'));
const target = document.getElementById('root');
if (!profile || !target) {
  throw new Error('Missing the dropdown animation profile or fixture root');
}

if (params.has('hydrate')) {
  hydrate(Fixture, { target, props: { profile }, recover: false });
  target.dataset.hydrated = 'true';
}
else {
  mount(Fixture, { target, props: { profile } });
}
