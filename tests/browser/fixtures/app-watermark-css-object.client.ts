// Mounts the wrapper style profile with the public package components.
import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import Fixture from './AppWatermarkCssObjects.svelte';

const target = document.getElementById('root');
if (!target) {
  throw new Error('Missing wrapper style fixture root');
}

const kind = new URLSearchParams(location.search).has('app') ? 'app' : 'watermark';
mount(Fixture, { target, props: { kind } });
