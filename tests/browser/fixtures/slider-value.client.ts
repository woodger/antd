import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import { sliderValueProfiles } from '../slider/slider-value-driver';
import SliderValueFixture from './SliderValueFixture.svelte';

const query = new URLSearchParams(location.search);
const profile = sliderValueProfiles.find(entry => entry.id === query.get('profile'));
const target = document.getElementById('root');
if (!profile || !target) {
  throw new Error('Missing the Slider ownership profile or its mount target');
}

mount(SliderValueFixture, { target, props: { profile } });
