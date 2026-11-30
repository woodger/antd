// Mounts Masonry or strictly hydrates the server-rendered Splitter fixture.
import '@woodger/antd/styles.css';
import { hydrate, mount } from 'svelte';
import Fixture from './SplitterMasonryCssObjects.svelte';

const target = document.getElementById('root');
if (!target) {
  throw new Error('Missing layout style fixture root');
}

const params = new URLSearchParams(location.search);
if (params.has('splitter')) {
  target.addEventListener('hydrate-splitter-css-object', () => {
    hydrate(Fixture, { target, props: { kind: 'splitter' }, recover: false });
    target.dataset.hydrated = 'true';
  }, { once: true });
}
else {
  mount(Fixture, { target, props: { kind: 'masonry' } });
}
target.dataset.ready = 'true';
