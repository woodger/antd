import '@woodger/antd/styles.css';
import { hydrate, mount } from 'svelte';
import { popupTriggerEventProfiles } from '../popup/popup-trigger-events-driver';
import Fixture from './PopupTriggerEventsFixture.svelte';

const params = new URLSearchParams(location.search);
const key = params.get('profile');
const profile = key === 'table-header' || key === 'table-icon'
  ? key : popupTriggerEventProfiles.find(name => name === key);
const target = document.getElementById('root');
if (!profile || !target) {
  throw new Error('Missing the popup trigger profile or fixture root');
}

if (params.has('hydrate')) {
  hydrate(Fixture, { target, props: { profile }, recover: false });
  target.dataset.hydrated = 'true';
}
else {
  mount(Fixture, { target, props: { profile } });
}
