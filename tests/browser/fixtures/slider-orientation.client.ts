import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import SliderOrientationCase from './SliderOrientationCase.svelte';

const target = document.getElementById('root');
if (!target) {
  throw new Error('Missing Slider orientation fixture root');
}

mount(SliderOrientationCase, { target });
