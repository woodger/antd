import '@woodger/antd/styles.css';
import { hydrate, mount } from 'svelte';
import MasonryItemRenderFixture from './MasonryItemRenderFixture.svelte';

const options = new URLSearchParams(location.search);
const target = document.getElementById('root');
if (!target) {
  throw new Error('Missing the Masonry renderer fixture root');
}

if (options.has('hydrate')) {
  hydrate(MasonryItemRenderFixture, { target, recover: false });
  target.dataset.hydrated = 'true';
}
else {
  mount(MasonryItemRenderFixture, { target });
}
