import '@woodger/antd/styles.css';
import { hydrate, mount } from 'svelte';
import TransferDataFixture from './TransferDataFixture.svelte';
import TransferSectionRenderersFixture from './TransferSectionRenderersFixture.svelte';
import { transferSectionProfiles } from '../transfer/transfer-section-renderers-driver';

const options = new URLSearchParams(location.search);
const profile = transferSectionProfiles.find(entry => entry === options.get('case'));
const target = document.getElementById('root');
if (!target) {
  throw new Error('Missing the Transfer renderer profile or fixture root');
}

if (options.get('case') === 'data') {
  mount(TransferDataFixture, { target });
}
else if (!profile) {
  throw new Error('Missing the Transfer renderer profile');
}
else if (options.has('hydrate')) {
  hydrate(TransferSectionRenderersFixture, { target, props: { profile }, recover: false });
  target.dataset.hydrated = 'true';
}
else {
  mount(TransferSectionRenderersFixture, { target, props: { profile } });
}
