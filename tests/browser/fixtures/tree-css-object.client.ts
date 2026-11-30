// Mounts the Tree style fixture through the public package entry point.
import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import TreeCssObjects from './TreeCssObjects.svelte';

const target = document.getElementById('root');
if (!target) {
  throw new Error('Missing Tree style fixture root');
}

mount(TreeCssObjects, { target });
