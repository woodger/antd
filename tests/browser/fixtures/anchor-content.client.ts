// Mounts or strictly hydrates the structured Anchor titles before testing updates and navigation.
import '@woodger/antd/styles.css';
import { hydrate, mount } from 'svelte';
import Fixture from './AnchorContentFixtures.svelte';

const target = document.getElementById('root');
if (!target) {
  throw new Error('Missing Anchor content root');
}

const params = new URLSearchParams(location.search);
const direction = params.get('direction') === 'horizontal' ? 'horizontal' : 'vertical';
const props = { direction } as const;
if (params.has('hydrate')) {
  target.addEventListener('hydrate-anchor-content', () => {
    hydrate(Fixture, { target, props, recover: false });
    target.dataset.hydrated = 'true';
  }, { once: true });
  target.dataset.hydrationReady = 'true';
}
else {
  mount(Fixture, { target, props });
}
