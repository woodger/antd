import '@woodger/antd/styles.css';
import { hydrate, mount } from 'svelte';
import PickerCellProducerFixture from './PickerCellProducerFixture.svelte';
import { pickerCellProducerFamilies } from './picker-cell-producer-cases';

const query = new URLSearchParams(location.search);
const family = pickerCellProducerFamilies.find(item => item === query.get('family'));
const target = document.getElementById('root');
if (!target || !family) {
  throw new Error('Missing the picker cell scenario or mount target');
}

if (query.has('hydrate')) {
  hydrate(PickerCellProducerFixture, { target, props: { family, initiallyOpen: true }, recover: false });
  target.dataset.hydrated = 'true';
}
else {
  mount(PickerCellProducerFixture, { target, props: { family } });
}
