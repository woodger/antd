import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import Fixture from './CascaderTokenSearchFixture.svelte';

const target = document.getElementById('mount');
if (!target) {
  throw new Error('The Cascader token search fixture requires a mount target');
}
const query = new URLSearchParams(location.search);
mount(Fixture, { target, props: { kind: query.get('kind') ?? 'single' } });
