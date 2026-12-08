// Opens the selected stretch profile using the built package.
import '@woodger/antd/styles.css';
import { hydrate, mount } from 'svelte';
import { popupStretchProfiles } from '../popup/popup-stretch-driver';
import Fixture from './PopupStretchFixture.svelte';

const params = new URLSearchParams(location.search);
const profile = popupStretchProfiles.find(name => name === params.get('profile'));
const target = document.getElementById('root');
if (!profile || !target) {
  throw new Error('Missing popup stretch profile or mount target');
}

if (params.has('hydrate')) {
  hydrate(Fixture, { target, props: { profile }, recover: false });
  target.dataset.hydrated = 'true';
}
else {
  mount(Fixture, { target, props: { profile } });
}
