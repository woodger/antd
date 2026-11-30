// Mounts the InputNumber reference profiles from the built package.
import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import InputNumberCssObjects from './InputNumberCssObjects.svelte';

const target = document.getElementById('root');
if (!target) {
  throw new Error('Missing InputNumber style fixture root');
}

mount(InputNumberCssObjects, { target });
