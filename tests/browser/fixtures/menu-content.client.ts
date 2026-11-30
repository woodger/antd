// Attaches the packaged Menu to an empty root or the exact server-rendered nodes.
import '@woodger/antd/styles.css';
import { hydrate, mount } from 'svelte';
import Fixture from './MenuContentFixtures.svelte';

const target = document.getElementById('root');
if (!target) {
  throw new Error('Missing Menu content fixture root');
}

const query = new URLSearchParams(location.search);
const direction = query.get('dir') === 'rtl' ? 'rtl' : 'ltr';
if (query.has('hydrate')) {
  hydrate(Fixture, { target, props: { direction }, recover: false });
  target.dataset.hydrated = 'true';
}
else {
  mount(Fixture, { target, props: { direction } });
}
