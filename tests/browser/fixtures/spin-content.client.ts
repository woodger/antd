import '@woodger/antd/styles.css';
import { hydrate, mount } from 'svelte';
import SpinContentFixture from './SpinContentFixture.svelte';

const target = document.getElementById('root');
if (!target) {
  throw new Error('Missing Spin content fixture root');
}

const params = new URLSearchParams(location.search);
if (params.has('hydrate')) {
  hydrate(SpinContentFixture, { target, recover: false });
  target.dataset.hydrated = 'true';
}
else {
  mount(SpinContentFixture, { target });
}
