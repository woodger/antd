// Connects the style profiles through mount or strict hydration.
import '@woodger/antd/styles.css';
import { hydrate, mount } from 'svelte';
import LayoutCssObjectFixtures from './LayoutCssObjectFixtures.svelte';

const target = document.getElementById('root');
if (!target) {
  throw new Error('Missing layout style fixture root');
}

const params = new URLSearchParams(location.search);
const kind = params.has('flex') ? 'flex' : params.has('space') ? 'space' : 'layout';
const props = { kind } as const;
if (params.has('hydrate')) {
  target.addEventListener('hydrate-layout-style', () => {
    hydrate(LayoutCssObjectFixtures, { props, target, recover: false });
    target.dataset.hydrated = 'true';
  }, { once: true });
}
else {
  mount(LayoutCssObjectFixtures, { props, target });
}
target.dataset.ready = 'true';
