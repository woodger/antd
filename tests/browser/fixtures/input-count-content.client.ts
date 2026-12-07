import '@woodger/antd/styles.css';
import { hydrate, mount } from 'svelte';
import InputCountContentFixture from './InputCountContentFixture.svelte';

const target = document.getElementById('root');
if (!target) {
  throw new Error('Missing composed count fixture root');
}

const params = new URLSearchParams(location.search);
if (params.has('hydrate')) {
  hydrate(InputCountContentFixture, { target, recover: false });
  target.dataset.hydrated = 'true';
}
else {
  mount(InputCountContentFixture, { target });
}
