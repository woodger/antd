// Mounts one card or description profile through the packaged components.
import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import CardDescriptionsCssObjectFixtures from './CardDescriptionsCssObjectFixtures.svelte';

const target = document.getElementById('root');
if (!target) {
  throw new Error('Missing card and descriptions fixture root');
}

const params = new URLSearchParams(location.search);
const kind = params.has('card') ? 'card' : 'descriptions';
const layout = params.has('vertical') ? 'vertical' : 'horizontal';
const bordered = params.has('bordered');
mount(CardDescriptionsCssObjectFixtures, { target, props: { kind, layout, bordered } });
