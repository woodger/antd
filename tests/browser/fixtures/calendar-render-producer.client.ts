import '@woodger/antd/styles.css';
import { hydrate, mount } from 'svelte';
import CalendarRenderProducerFixture from './CalendarRenderProducerFixture.svelte';

const query = new URLSearchParams(location.search);
const target = document.getElementById('root');
const props = { full: query.has('full') };
if (!target) {
  throw new Error('Missing the Calendar mount target');
}

if (query.has('hydrate')) {
  hydrate(CalendarRenderProducerFixture, { target, props, recover: false });
  target.dataset.hydrated = 'true';
}
else {
  mount(CalendarRenderProducerFixture, { target, props });
}
