// Hydrates the cover and its action using the same drawing type as the server.
import '@woodger/antd/styles.css';
import { hydrate } from 'svelte';
import QRCodeComputedStatusFixture from './QRCodeComputedStatusFixture.svelte';

const target = document.getElementById('root');
if (!target) {
  throw new Error('Missing QRCode status fixture root');
}

const params = new URLSearchParams(location.search);
const type = params.get('type') === 'svg' ? 'svg' : 'canvas';
hydrate(QRCodeComputedStatusFixture, { target, props: { type }, recover: false });
target.dataset.hydrated = 'true';
