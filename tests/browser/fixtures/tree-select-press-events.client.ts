import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import Fixture from './TreeSelectPressEventsFixture.svelte';

const target = document.getElementById('mount');
if (!target) {
  throw new Error('Missing the TreeSelect press fixture target');
}
const profile = new URLSearchParams(location.search).get('profile') ?? 'default';
mount(Fixture, { target, props: { profile } });
