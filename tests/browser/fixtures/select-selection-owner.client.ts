import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import Fixture from './SelectSelectionOwnerFixture.svelte';
import OpenOwner from './SelectOpenOwnerFixture.svelte';

const target = document.getElementById('mount');
if (!target) {
  throw new Error('Missing the Select owner fixture target');
}
const query = new URLSearchParams(location.search);
if (query.get('scenario') === 'close') {
  mount(OpenOwner, { target, props: { bound: query.has('bound') } });
}
else {
  const profile = query.get('profile') ?? 'single';
  mount(Fixture, { target, props: { profile } });
}
