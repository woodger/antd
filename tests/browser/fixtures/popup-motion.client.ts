// Loads the built package in the browser with strict hydration when requested.
import '@woodger/antd/styles.css';
import { hydrate, mount } from 'svelte';
import { popupMotionProfiles } from '../popup/popup-motion-driver';
import Fixture from './PopupMotionFixture.svelte';

const params = new URLSearchParams(location.search);
const profile = popupMotionProfiles.find(name => name === params.get('profile'));
const target = document.getElementById('root');
if (!profile || !target) {
  throw new Error('Missing the popup motion profile or fixture root');
}

if (params.has('hydrate')) {
  hydrate(Fixture, { target, props: { profile }, recover: false });
  target.dataset.hydrated = 'true';
}
else {
  mount(Fixture, { target, props: { profile } });
}
