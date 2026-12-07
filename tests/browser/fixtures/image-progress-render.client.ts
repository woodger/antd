import '@woodger/antd/styles.css';
import { hydrate, mount } from 'svelte';
import Fixture from './ImageProgressRenderFixture.svelte';

const target = document.getElementById('root');
if (!target) {
  throw new Error('Missing the Image progress renderer fixture root');
}

if (location.search === '?hydrate') {
  hydrate(Fixture, { target, recover: false });
  target.dataset.hydrated = 'true';
}
else {
  mount(Fixture, { target });
}
