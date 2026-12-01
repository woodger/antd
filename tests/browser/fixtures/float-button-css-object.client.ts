// Mounts the FloatButton styles fixture through the public package entry point.
import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import FloatButtonCssObjects from './FloatButtonCssObjects.svelte';

const target = document.getElementById('root');
if (!target) {
  throw new Error('Missing FloatButton style fixture root');
}

mount(FloatButtonCssObjects, { target });
