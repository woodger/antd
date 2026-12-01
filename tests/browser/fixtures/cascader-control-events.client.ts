import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import Fixture from './CascaderControlEventsFixture.svelte';

const target = document.getElementById('mount');
if (!target) {
  throw new Error('The Cascader control fixture requires a mount target');
}
const query = new URLSearchParams(location.search);
mount(Fixture, { target, props: { profile: query.get('profile') ?? 'default' } });
