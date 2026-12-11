import '@woodger/antd/styles.css';
import { hydrate, mount } from 'svelte';
import { popupSurfaceProfiles } from '../popup/popup-surface-driver';
import Fixture from './PopupSurfaceFixture.svelte';

const params = new URLSearchParams(location.search);
const profile = popupSurfaceProfiles.find(name => name === params.get('profile'));
const target = document.getElementById('root');
if (!profile || !target) {
  throw new Error('Missing the popup surface profile or fixture root');
}

if (params.has('hydrate')) {
  hydrate(Fixture, { target, props: { profile }, recover: false });
  target.dataset.hydrated = 'true';
}
else {
  mount(Fixture, { target, props: { profile } });
}
