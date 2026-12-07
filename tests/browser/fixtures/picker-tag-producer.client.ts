import '@woodger/antd/styles.css';
import { hydrate, mount } from 'svelte';
import PickerTagProducerFixture from './PickerTagProducerFixture.svelte';

const params = new URLSearchParams(location.search);
const target = document.getElementById('root');
const family = params.get('family');
if (!target || (family !== 'date' && family !== 'time')) {
  throw new Error('Missing picker family or mount target');
}

if (params.has('hydrate')) {
  hydrate(PickerTagProducerFixture, { target, props: { family }, recover: false });
  target.dataset.hydrated = 'true';
}
else {
  mount(PickerTagProducerFixture, { target, props: { family, responsive: params.has('responsive') } });
}
