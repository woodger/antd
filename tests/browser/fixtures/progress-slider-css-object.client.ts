// Mounts the measured Progress and Slider profiles through the built package.
import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import ProgressCssObjects from './ProgressCssObjects.svelte';
import SliderCssObjects from './SliderCssObjects.svelte';

const target = document.getElementById('root');
if (!target) {
  throw new Error('Missing style fixture root');
}

const query = new URLSearchParams(location.search);
const fixture = query.get('fixture');
if (fixture !== 'progress' && fixture !== 'slider') {
  throw new Error('Missing Progress or Slider style fixture');
}

const component = fixture === 'progress' ? ProgressCssObjects : SliderCssObjects;
mount(component, { target });
