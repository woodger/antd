// Mounts or strictly hydrates the built InputNumber with the same initial handler props.
import '@woodger/antd/styles.css';
import { hydrate, mount } from 'svelte';
import Fixture from './InputNumberHandlersFixture.svelte';

const target = document.getElementById('root');
if (!target) {
  throw new Error('Missing the InputNumber handler fixture root');
}

const search = new URLSearchParams(location.search);
const mode = search.get('mode') === 'spinner' ? 'spinner' : 'input';
if (search.has('hydrate')) {
  hydrate(Fixture, { target, props: { mode, initialStage: 2 }, recover: false });
  target.dataset.hydrated = 'true';
}
else {
  mount(Fixture, { target, props: { mode, uncontrolled: search.has('uncontrolled') } });
}
