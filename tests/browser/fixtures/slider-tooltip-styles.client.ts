// Mounts the published Slider with its typed tooltip slot styles.
import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import { sliderTooltipStyleProfiles } from '../slider/slider-tooltip-styles-driver';
import Fixture from './SliderTooltipStylesFixture.svelte';

const target = document.getElementById('root');
const requested = new URLSearchParams(location.search).get('profile');
const profile = sliderTooltipStyleProfiles.find(name => requested === name);
if (!target || !profile) {
  throw new Error('Missing Slider tooltip styles root or profile');
}

mount(Fixture, { target, props: { profile } });
