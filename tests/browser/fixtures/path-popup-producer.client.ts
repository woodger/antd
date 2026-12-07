import '@woodger/antd/styles.css';
import { hydrate, mount } from 'svelte';
import { pathPopupFamilies } from '../popup/path-popup-producer-driver';
import PathPopupProducerFixture from './PathPopupProducerFixture.svelte';

const query = new URLSearchParams(location.search);
const family = pathPopupFamilies.find(item => item === query.get('family'));
const target = document.getElementById('root');
if (!target || !family) {
  throw new Error('Missing the popup producer family or mount target');
}

if (query.has('hydrate')) {
  hydrate(PathPopupProducerFixture, { target, props: { family, initialOpen: true }, recover: false });
  target.dataset.hydrated = 'true';
}
else {
  mount(PathPopupProducerFixture, { target, props: { family } });
}
