import '@woodger/antd/styles.css';
import { hydrate, mount } from 'svelte';
import { expansionProducerProfiles } from '../table-expansion-render-producer-driver';
import Fixture from './TableExpansionRenderProducerFixture.svelte';

const target = document.getElementById('root');
const query = new URLSearchParams(location.search);
const profile = expansionProducerProfiles.find(item => item === query.get('profile'));
if (!target || !profile) {
  throw new Error('Missing the Table expansion profile or mount target');
}

if (query.has('hydrate')) {
  hydrate(Fixture, { target, props: { profile }, recover: false });
  target.dataset.hydrated = 'true';
}
else {
  mount(Fixture, { target, props: { profile } });
}
