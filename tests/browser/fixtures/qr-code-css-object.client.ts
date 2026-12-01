// Mounts the measured QRCode styles from the built package.
import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import QRCodeCssObjects from './QRCodeCssObjects.svelte';

const target = document.getElementById('root');
if (!target) {
  throw new Error('Missing QRCode style fixture root');
}

mount(QRCodeCssObjects, { target });
