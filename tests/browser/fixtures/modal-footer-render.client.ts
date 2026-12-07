import '@woodger/antd/styles.css';
import { hydrate, mount } from 'svelte';
import Fixture from './ModalFooterRenderFixture.svelte';
import { modalFooterProfiles } from '../modal/modal-footer-render-driver';

const target = document.getElementById('root');
if (!target) {
  throw new Error('Missing the Modal footer renderer fixture root');
}

const options = new URLSearchParams(location.search);
const profile = modalFooterProfiles.find(item => item === options.get('profile')) ?? 'lazy';
if (options.has('hydrate')) {
  hydrate(Fixture, { target, props: { profile }, recover: false });
  target.dataset.hydrated = 'true';
}
else {
  mount(Fixture, { target, props: { profile } });
}
