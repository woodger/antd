import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import Fixture from './TreeSelectPressEventsFixture.svelte';

const target = document.getElementById('mount');
if (!target) {
  throw new Error('Missing the TreeSelect press fixture target');
}
const query = new URLSearchParams(location.search);
const profile = query.get('profile') ?? 'default';
const hover = query.get('hover') === 'true';
mount(Fixture, { target, props: { profile, hover } });
