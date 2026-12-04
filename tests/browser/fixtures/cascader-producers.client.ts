// Attaches the public package renderers to the same fixture used for server markup.
import '@woodger/antd/styles.css';
import { hydrate, mount } from 'svelte';
import { cascaderProducerModes } from '../cascader/cascader-producers-driver';
import CascaderProducersFixture from './CascaderProducersFixture.svelte';

const query = new URLSearchParams(location.search);
const mode = cascaderProducerModes.find(item => item === query.get('mode'));
const target = document.getElementById('root');
if (!target || !mode) {
  throw new Error('Missing the Cascader producer mode or mount target');
}

if (query.has('hydrate')) {
  hydrate(CascaderProducersFixture, { target, props: { mode, initialOpen: true }, recover: false });
  target.dataset.hydrated = 'true';
}
else {
  mount(CascaderProducersFixture, { target, props: { mode } });
}
