// Loads the packaged Pagination with authored icon and confirmation content.
import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import Fixture from './PaginationContentFixtures.svelte';

const target = document.getElementById('root');
if (!target) {
  throw new Error('Missing Pagination content root');
}

const params = new URLSearchParams(location.search);
mount(Fixture, { target, props: { simple: params.has('simple') } });
