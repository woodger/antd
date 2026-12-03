import '@woodger/antd/styles.css';
import { hydrate, mount } from 'svelte';
import EmptyContentCase from './EmptyContentCase.svelte';

const target = document.getElementById('root');
if (!target) {
  throw new Error('Missing Empty content fixture root');
}

const params = new URLSearchParams(location.search);
if (params.has('hydrate')) {
  hydrate(EmptyContentCase, { target, recover: false });
  target.dataset.hydrated = 'true';
}
else {
  mount(EmptyContentCase, { target });
}
