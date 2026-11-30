// Loads the packaged layout and allows the test to hydrate its server HTML with recovery disabled.
import '@woodger/antd/styles.css';
import { hydrate, mount } from 'svelte';
import Fixture from './SpaceContentFixtures.svelte';

const target = document.getElementById('root');
if (!target) {
  throw new Error('Missing Space content root');
}

const params = new URLSearchParams(location.search);
const props = { direction: params.get('direction') === 'rtl' ? 'rtl' : 'ltr' } as const;
if (params.has('hydrate')) {
  target.addEventListener('hydrate-space-content', () => {
    hydrate(Fixture, { target, props, recover: false });
    target.dataset.hydrated = 'true';
  }, { once: true });
  target.dataset.hydrationReady = 'true';
}
else {
  mount(Fixture, { target, props });
}
