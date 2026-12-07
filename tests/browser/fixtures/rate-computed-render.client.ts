// Загружает стенд Rate из собранного публичного пакета.
import '@woodger/antd/styles.css';
import { hydrate, mount } from 'svelte';
import RateComputedRenderFixture from './RateComputedRenderFixture.svelte';

const target = document.getElementById('root');
if (!target) {
  throw new Error('Missing computed Rate fixture root');
}

const params = new URLSearchParams(location.search);
const props = { direction: params.get('direction') === 'rtl' ? 'rtl' as const : 'ltr' as const };
if (params.has('hydrate')) {
  hydrate(RateComputedRenderFixture, { target, props, recover: false });
  target.dataset.hydrated = 'true';
}
else {
  mount(RateComputedRenderFixture, { target, props });
}
