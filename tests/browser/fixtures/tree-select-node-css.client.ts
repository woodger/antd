// Mounts data and declarative TreeSelect nodes through the public package entry point.
import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import TreeSelectNodeCssObjects from './TreeSelectNodeCssObjects.svelte';

const target = document.getElementById('root');
if (!target) {
  throw new Error('Missing TreeSelect node style fixture root');
}

mount(TreeSelectNodeCssObjects, { target });
