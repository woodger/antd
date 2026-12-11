// Mounts the selected cache profile from the built package.
import '@woodger/antd/styles.css';
import { hydrate, mount } from 'svelte';
import { popupCacheCases } from '../popup/popup-content-cache-driver';
import Fixture from './PopupContentCacheFixture.svelte';

const params = new URLSearchParams(location.search);
const profile = popupCacheCases.find(entry => entry.id === params.get('profile'));
const target = document.getElementById('root');
if (!profile || !target) {
  throw new Error('Missing popup content cache profile or mount target');
}

if (params.has('hydrate')) {
  hydrate(Fixture, { target, props: { profile }, recover: false });
  target.dataset.hydrated = 'true';
}
else {
  mount(Fixture, { target, props: { profile } });
}
