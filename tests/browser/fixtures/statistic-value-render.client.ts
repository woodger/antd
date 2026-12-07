import '@woodger/antd/styles.css';
import { hydrate, mount } from 'svelte';
import StatisticValueRenderFixture from './StatisticValueRenderFixture.svelte';

const options = new URLSearchParams(location.search);
const target = document.getElementById('root');
if (!target) {
  throw new Error('Missing the Statistic renderer fixture root');
}

if (options.has('hydrate')) {
  hydrate(StatisticValueRenderFixture, { target, recover: false });
  target.dataset.hydrated = 'true';
}
else {
  mount(StatisticValueRenderFixture, { target });
}
