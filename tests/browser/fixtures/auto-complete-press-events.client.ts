import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import Fixture from './AutoCompletePressEventsFixture.svelte';

const target = document.getElementById('mount');
if (!target) {
  throw new Error('Missing the AutoComplete press fixture target');
}
const profile = new URLSearchParams(location.search).get('profile') ?? 'default';
mount(Fixture, { target, props: { profile } });
