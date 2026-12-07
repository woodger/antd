import '@woodger/antd/styles.css';
import { hydrate, mount } from 'svelte';
import Fixture from './DialogPanelRenderFixture.svelte';
import { dialogPanelProfiles } from '../dialog/dialog-panel-render-driver';

const target = document.getElementById('root');
if (!target) {
  throw new Error('Missing the dialog panel renderer fixture root');
}

const options = new URLSearchParams(location.search);
const profile = dialogPanelProfiles.find(item => item.id === options.get('profile'))
  ?? dialogPanelProfiles[0];
const props = { profile, confirmations: options.has('confirmations') };
if (options.has('hydrate')) {
  hydrate(Fixture, { target, props, recover: false });
  target.dataset.hydrated = 'true';
}
else {
  mount(Fixture, { target, props });
}
