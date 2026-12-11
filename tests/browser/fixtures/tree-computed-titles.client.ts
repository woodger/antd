// Монтирует стенд заголовков из публичного пакета.
import '@woodger/antd/styles.css';
import { hydrate, mount } from 'svelte';
import TreeComputedTitlesFixture from './TreeComputedTitlesFixture.svelte';
import { computedTitleProfiles } from '../tree/tree-computed-titles-data';

const params = new URLSearchParams(location.search);
const profile = computedTitleProfiles.find(item => item === params.get('profile')) ?? 'labeled';
const target = document.getElementById('root');
if (!target) {
  throw new Error('Missing computed tree title fixture root');
}

if (params.has('hydrate')) {
  hydrate(TreeComputedTitlesFixture, { target, props: { profile }, recover: false });
  target.dataset.hydrated = 'true';
}
else {
  mount(TreeComputedTitlesFixture, { target, props: { profile } });
}
