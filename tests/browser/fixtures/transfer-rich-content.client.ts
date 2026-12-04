import '@woodger/antd/styles.css';
import { hydrate, mount } from 'svelte';
import TransferRichContentFixture from './TransferRichContentFixture.svelte';
import { transferRichContentProfiles } from '../transfer/transfer-rich-content-driver';

const options = new URLSearchParams(location.search);
const profile = transferRichContentProfiles.find(entry => entry.id === options.get('case'));
const hydrating = options.has('hydrate');
const target = document.getElementById(hydrating ? 'root' : 'mount');
if (!profile || !target) {
  throw new Error('Missing the Transfer content profile or mount target');
}

if (hydrating) {
  hydrate(TransferRichContentFixture, { target, props: { profile }, recover: false });
  target.dataset.hydrated = 'true';
}
else {
  mount(TransferRichContentFixture, { target, props: { profile } });
}
