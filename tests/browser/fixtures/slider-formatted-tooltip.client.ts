// Mounts the public Slider fixture with a formatter that changes its rendered content.
import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import Fixture from './SliderFormattedTooltipFixtures.svelte';

const target = document.getElementById('root');
if (!target) {
  throw new Error('Missing Slider formatted tooltip root');
}

const params = new URLSearchParams(location.search);
mount(Fixture, { target, props: { profile: params.get('profile') ?? 'single' } });
