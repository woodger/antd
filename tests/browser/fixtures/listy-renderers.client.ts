import '@woodger/antd/styles.css';
import { hydrate, mount } from 'svelte';
import { listyRendererProfiles } from '../listy/listy-renderers-driver';
import ListyRenderersFixture from './ListyRenderersFixture.svelte';

const query = new URLSearchParams(location.search);
const profile = listyRendererProfiles.find(entry => entry === query.get('profile'));
const target = document.getElementById('root');
if (!profile || !target) {
  throw new Error('Missing the Listy renderer profile or its mount target');
}

if (query.has('hydrate')) {
  hydrate(ListyRenderersFixture, { target, props: { profile }, recover: false });
  target.dataset.hydrated = 'true';
}
else {
  mount(ListyRenderersFixture, { target, props: { profile } });
}
