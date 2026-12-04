import '@woodger/antd/styles.css';
import { hydrate, mount } from 'svelte';
import {
  confirmationProducerProfiles, type ConfirmationProducerSlot
} from '../popconfirm/popconfirm-producer-driver';
import ConfirmationProducerFixture from './ConfirmationProducerFixture.svelte';

const options = new URLSearchParams(location.search);
const profile = confirmationProducerProfiles.find(entry => entry.id === options.get('case'));
const target = document.getElementById('root');
if (!profile || !target) {
  throw new Error('Missing the Popconfirm producer profile or mount target');
}

window.confirmationProducerCalls = [];

/** Records the input phase when the component actually calls the producer. */
function onProduce(phase: number, slot: ConfirmationProducerSlot) {
  window.confirmationProducerCalls.push([phase, slot]);
}

const props = { profile, shared: options.has('shared'), onProduce };

if (options.has('hydrate')) {
  hydrate(ConfirmationProducerFixture, { target, props, recover: false });
  target.dataset.hydrated = 'true';
}
else {
  mount(ConfirmationProducerFixture, { target, props });
}
