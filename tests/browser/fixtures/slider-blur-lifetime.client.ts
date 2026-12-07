import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import { sliderBlurProfiles } from '../slider/slider-blur-lifetime-driver';
import SliderBlurLifetimeFixture from './SliderBlurLifetimeFixture.svelte';

const id = new URLSearchParams(location.search).get('profile');
const profile = sliderBlurProfiles.find(entry => entry.id === id);
const target = document.getElementById('root');
if (!target || !profile) {
  throw new Error('Missing Slider blur fixture root or profile');
}

mount(SliderBlurLifetimeFixture, { target, props: { profile } });
