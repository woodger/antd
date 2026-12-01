import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import Fixture from './TreeSelectSelectionOwnerFixture.svelte';

const target = document.getElementById('mount');
if (!target) {
  throw new Error('Missing the TreeSelect owner fixture target');
}
const query = new URLSearchParams(location.search);
const profile = query.get('profile') ?? 'single';
mount(Fixture, { target, props: { profile } });
