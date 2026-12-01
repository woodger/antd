import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import Fixture from './SelectQueryOwnerFixture.svelte';

const target = document.getElementById('mount');
if (!target) {
  throw new Error('Missing the Select query fixture target');
}
const query = new URLSearchParams(location.search);
mount(Fixture, {
  target,
  props: {
    mode: query.get('mode') ?? 'single',
    editor: query.get('editor') ?? 'default',
    reaction: query.get('reaction') ?? 'type-ordinary'
  }
});
