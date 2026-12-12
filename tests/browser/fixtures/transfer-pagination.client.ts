import '@woodger/antd/styles.css';
import { hydrate, mount } from 'svelte';
import TransferPaginationFixture from './TransferPaginationFixture.svelte';

const target = document.getElementById('root');
if (!target) {
  throw new Error('Missing the Transfer pagination fixture root');
}

if (target.hasChildNodes()) {
  hydrate(TransferPaginationFixture, { target, recover: false });
  target.dataset.hydrated = 'true';
}
else {
  mount(TransferPaginationFixture, { target });
}
