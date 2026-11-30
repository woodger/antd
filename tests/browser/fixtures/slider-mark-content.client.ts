// Mounts public single and range Slider fixtures with structured labels on their stops.
import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import Fixture from './SliderMarkContentFixtures.svelte';

const target = document.getElementById('root');
if (!target) {
  throw new Error('Missing Slider mark content root');
}

const params = new URLSearchParams(location.search);
mount(Fixture, { target, props: { profile: params.get('profile') ?? 'single' } });
