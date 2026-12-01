// Mounts the Typography style fixture through the public package entry point.
import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import TypographyCssObjects from './TypographyCssObjects.svelte';

const target = document.getElementById('root');
if (!target) {
  throw new Error('Missing Typography style fixture root');
}

mount(TypographyCssObjects, { target });
