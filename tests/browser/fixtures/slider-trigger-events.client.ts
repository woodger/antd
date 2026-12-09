import '@woodger/antd/styles.css';
import { hydrate, mount } from 'svelte';
import { sliderTriggerProfiles } from '../slider/slider-trigger-events-driver';
import Fixture from './SliderTriggerEventsFixture.svelte';

const params = new URLSearchParams(location.search);
const profile = sliderTriggerProfiles.find(name => name === params.get('profile'));
const target = document.getElementById('root');
if (!profile || !target) {
  throw new Error('Missing the Slider trigger profile or fixture root');
}

if (params.has('hydrate')) {
  hydrate(Fixture, { target, props: { profile }, recover: false });
  target.dataset.hydrated = 'true';
}
else {
  mount(Fixture, { target, props: { profile } });
}
