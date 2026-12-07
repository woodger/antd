import '@woodger/antd/styles.css';
import { hydrate, mount } from 'svelte';
import Fixture from './StepsIconRendererFixture.svelte';

const target = document.getElementById('root');
if (!target) {
  throw new Error('Missing the Steps icon renderer target');
}

const query = new URLSearchParams(location.search);
if (query.has('hydrate')) {
  hydrate(Fixture, { target, recover: false, props: { initialMode: 'Build icon' } });
  target.dataset.hydrated = 'true';
}
else {
  mount(Fixture, { target });
}
