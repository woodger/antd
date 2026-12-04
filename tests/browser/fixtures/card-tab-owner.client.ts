import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import Fixture from './CardTabOwnerFixture.svelte';
import SizeFixture from './CardTabSizeFixture.svelte';

const target = document.getElementById('root');
if (!target) {
  throw new Error('Missing Card tab ownership fixture target');
}
const query = new URLSearchParams(location.search);
const binding = query.has('binding');
const profile = query.get('profile') ?? undefined;
if (query.has('tab-size')) {
  mount(SizeFixture, { target });
}
else {
  mount(Fixture, { target, props: { binding, profile } });
}
