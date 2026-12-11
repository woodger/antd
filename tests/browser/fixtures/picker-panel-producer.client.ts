import '@woodger/antd/styles.css';
import { hydrate, mount } from 'svelte';
import PickerPanelProducerFixture from './PickerPanelProducerFixture.svelte';
import { pickerPanelProducerCases } from './picker-panel-producer-cases';

const query = new URLSearchParams(location.search);
const profile = pickerPanelProducerCases.find(candidate => candidate.id === query.get('case'));
const target = document.getElementById('root');
if (!target || !profile) {
  throw new Error('Missing the picker panel scenario or mount target');
}

if (query.has('hydrate')) {
  hydrate(PickerPanelProducerFixture, { target, props: { profile, initiallyOpen: true }, recover: false });
  target.dataset.hydrated = 'true';
}
else {
  mount(PickerPanelProducerFixture, { target, props: { profile } });
}
