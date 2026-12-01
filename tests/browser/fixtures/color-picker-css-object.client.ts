// Mounts the style reference through the built ColorPicker package.
import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import ColorPickerCssObjects from './ColorPickerCssObjects.svelte';

const target = document.getElementById('root');
if (!target) {
  throw new Error('Missing ColorPicker style fixture root');
}

mount(ColorPickerCssObjects, { target });
