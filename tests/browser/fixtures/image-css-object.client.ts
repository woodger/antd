// Mounts the Image style reference from the built package.
import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import ImageCssObjects from './ImageCssObjects.svelte';

const target = document.getElementById('root');
if (!target) {
  throw new Error('Missing Image style fixture root');
}

mount(ImageCssObjects, { target });
