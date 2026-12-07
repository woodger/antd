import '@woodger/antd/styles.css';
import { hydrate, mount } from 'svelte';
import {
  overlayProducerProfiles, type OverlayProducerProfile, type OverlayProducerSlot
} from '../popup/overlay-producer-driver';
import OverlayProducerFixture from './OverlayProducerFixture.svelte';

const options = new URLSearchParams(location.search);
const id = options.get('case');
const profile: OverlayProducerProfile | 'avatar' | 'typography' | undefined =
  id === 'avatar' || id === 'typography' ? id : overlayProducerProfiles.find(entry => entry.id === id);
const target = document.getElementById('root');
if (!profile || !target) {
  throw new Error('Missing the overlay producer profile or mount target');
}

window.overlayProducerCalls = [];

/** Lets the browser check preparation while the popup DOM is hidden. */
function onProduce(phase: number, slot: OverlayProducerSlot) {
  window.overlayProducerCalls.push([phase, slot]);
}

const props = { profile, onProduce };

if (options.has('hydrate')) {
  hydrate(OverlayProducerFixture, { target, props, recover: false });
  target.dataset.hydrated = 'true';
}
else {
  mount(OverlayProducerFixture, { target, props });
}
