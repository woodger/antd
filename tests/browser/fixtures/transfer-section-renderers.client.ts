import '@woodger/antd/styles.css';
import { hydrate, mount } from 'svelte';
import TransferSectionRenderersFixture from './TransferSectionRenderersFixture.svelte';
import { transferSectionProfiles } from '../transfer/transfer-section-renderers-driver';

const options = new URLSearchParams(location.search);
const profile = transferSectionProfiles.find(entry => entry === options.get('case'));
const target = document.getElementById('root');
if (!profile || !target) {
  throw new Error('Missing the Transfer renderer profile or fixture root');
}

if (options.has('hydrate')) {
  hydrate(TransferSectionRenderersFixture, { target, props: { profile }, recover: false });
  target.dataset.hydrated = 'true';
}
else {
  mount(TransferSectionRenderersFixture, { target, props: { profile } });
}
