import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import { sliderTooltipOutsideProfiles } from '../slider/slider-tooltip-outside-driver';
import SliderTooltipOutsideFixture from './SliderTooltipOutsideFixture.svelte';

const query = new URLSearchParams(location.search);
const profileId = query.get('profile');
const profile = sliderTooltipOutsideProfiles.find(entry => entry.id === profileId);
const target = document.getElementById('root');

if (!target || !profile) throw new Error('Missing Slider tooltip outside-press fixture');
mount(SliderTooltipOutsideFixture, { target, props: { profile } });
