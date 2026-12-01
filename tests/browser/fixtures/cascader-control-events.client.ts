import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import Fixture from './CascaderControlEventsFixture.svelte';
import SelectionOwner from './CascaderSelectionOwnerFixture.svelte';

const target = document.getElementById('mount');
if (!target) {
  throw new Error('The Cascader control fixture requires a mount target');
}
const query = new URLSearchParams(location.search);
const profile = query.get('profile') ?? 'default';
if (query.get('scenario') === 'selection-owner') {
  mount(SelectionOwner, { target, props: { profile } });
}
else {
  mount(Fixture, { target, props: { profile } });
}
