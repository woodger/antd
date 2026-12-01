import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import Fixture from './ChoiceMouseBoundaryFixture.svelte';

const query = new URLSearchParams(location.search);
const target = document.getElementById('mount');
if (!target) {
  throw new Error('The selector mouse boundary fixture requires a mount target');
}

const profile = {
  family: query.get('family') ?? 'select',
  kind: query.get('kind') ?? 'default'
};
mount(Fixture, { target, props: { profile } });
