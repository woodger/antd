// Mounts the selected Carousel profile from the public package.
import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import { carouselHeightProfiles } from '../carousel/carousel-adaptive-height-driver';
import Fixture from './CarouselAdaptiveHeightFixture.svelte';

const target = document.getElementById('root');
const id = new URLSearchParams(location.search).get('profile');
const mode = carouselHeightProfiles.find(candidate => candidate === id);
if (!target || !mode) throw new Error('Missing Carousel height profile');

mount(Fixture, { target, props: { mode } });
