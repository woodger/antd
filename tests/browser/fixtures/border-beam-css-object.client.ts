// Mounts the BorderBeam layer style case through the public package entry point.
import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import BorderBeamCssObjects from './BorderBeamCssObjects.svelte';

const root = document.getElementById('root');
if (!root) {
  throw new Error('Missing BorderBeam style fixture root');
}

mount(BorderBeamCssObjects, { target: root });
