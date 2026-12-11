import '@woodger/antd/styles.css';
import { hydrate, mount } from 'svelte';
import { selectionProducerProfiles } from '../table-selection-render-producer-driver';
import Fixture from './TableSelectionRenderProducerFixture.svelte';

const target = document.getElementById('root');
const query = new URLSearchParams(location.search);
const profile = selectionProducerProfiles.find(item => item === query.get('profile'));
if (!target || !profile) {
  throw new Error('Missing the Table selection fixture profile or mount target');
}

if (query.has('hydrate')) {
  hydrate(Fixture, { target, props: { profile }, recover: false });
  target.dataset.hydrated = 'true';
}
else {
  mount(Fixture, { target, props: { profile } });
}
