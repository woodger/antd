import '@woodger/antd/styles.css';
import { hydrate, mount } from 'svelte';
import Fixture from './ImagePreviewRenderFixture.svelte';

const target = document.getElementById('root');
if (!target) {
  throw new Error('Missing the Image preview renderer fixture root');
}

const parameters = new URLSearchParams(location.search);
const props = { group: parameters.has('group') };
if (parameters.has('hydrate')) {
  hydrate(Fixture, { target, props, recover: false });
  target.dataset.hydrated = 'true';
}
else {
  mount(Fixture, { target, props });
}
