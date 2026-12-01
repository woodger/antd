// Mounts the Carousel style reference from the built package.
import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import CarouselCssObjects from './CarouselCssObjects.svelte';

const target = document.getElementById('root');
if (!target) {
  throw new Error('Missing Carousel style fixture root');
}

mount(CarouselCssObjects, { target });
