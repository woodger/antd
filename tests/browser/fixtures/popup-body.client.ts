import '@woodger/antd/styles.css';
import { hydrate, mount } from 'svelte';
import { popupBodyProfiles, popupBodyServerStates } from '../popup/popup-body-driver';
import Fixture from './PopupBodyFixture.svelte';

const params = new URLSearchParams(location.search);
const profile = popupBodyProfiles.find(name => name === params.get('profile'));
const serverState = popupBodyServerStates.find(state => state === params.get('serverState'));
const target = document.getElementById('root');
if (!profile || !target) {
  throw new Error('Missing the popup body fixture profile or root');
}

/** Marks producer activity only while the browser fixture is running. */
function onProduce() {
  document.getElementById('popup-body-stage')?.setAttribute('data-produced', 'true');
}

const props = { profile, onProduce, serverState };
if (params.has('hydrate')) {
  hydrate(Fixture, { target, props, recover: false });
  target.dataset.hydrated = 'true';
}
else {
  mount(Fixture, { target, props });
}
