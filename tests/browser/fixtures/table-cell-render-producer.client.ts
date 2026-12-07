import '@woodger/antd/styles.css';
import { hydrate, mount } from 'svelte';
import Fixture from './TableCellRenderProducerFixture.svelte';

const target = document.getElementById('root');
if (!target) {
  throw new Error('Missing the Table cell producer mount target');
}

const query = new URLSearchParams(location.search);
const props = { virtual: query.has('virtual') };
if (query.has('hydrate')) {
  hydrate(Fixture, { target, props, recover: false });
  target.dataset.hydrated = 'true';
}
else {
  mount(Fixture, { target, props });
}
