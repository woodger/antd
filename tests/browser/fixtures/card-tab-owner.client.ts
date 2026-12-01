import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import Fixture from './CardTabOwnerFixture.svelte';

const target = document.getElementById('root');
if (!target) {
  throw new Error('Missing Card tab ownership fixture target');
}
const binding = new URLSearchParams(location.search).has('binding');
mount(Fixture, { target, props: { binding } });
