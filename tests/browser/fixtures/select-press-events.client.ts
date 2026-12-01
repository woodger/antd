import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import Fixture from './SelectPressEventsFixture.svelte';

const target = document.getElementById('mount');
if (!target) {
  throw new Error('Missing the Select press fixture target');
}
const profile = new URLSearchParams(location.search).get('profile') ?? 'default';
mount(Fixture, { target, props: { profile } });
