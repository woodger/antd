// Mounts the scalar Slider with its native input and a visible measuring handle.
import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import Fixture from './SliderHandleHoverFixtures.svelte';

const target = document.getElementById('root');
if (!target) {
  throw new Error('Missing Slider hover root');
}

const params = new URLSearchParams(location.search);
mount(Fixture, { target, props: { id: params.get('profile') ?? 'horizontal' } });
