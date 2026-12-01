import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import Fixture from './AutoCompleteQueryOwnerFixture.svelte';

const target = document.getElementById('mount');
if (!target) {
  throw new Error('Missing the AutoComplete query fixture target');
}
const query = new URLSearchParams(location.search);
mount(Fixture, {
  target,
  props: {
    editor: query.get('editor') ?? 'default',
    reaction: query.get('reaction') ?? 'ordinary'
  }
});
