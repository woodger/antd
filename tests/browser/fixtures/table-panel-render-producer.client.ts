import '@woodger/antd/styles.css';
import { hydrate, mount } from 'svelte';
import { tablePanelProducerProfiles } from '../table-panel-render-producer-driver';
import Fixture from './TablePanelRenderProducerFixture.svelte';

const target = document.getElementById('root');
const query = new URLSearchParams(location.search);
const profile = tablePanelProducerProfiles.find(item => item === query.get('profile'));
if (!target || !profile) {
  throw new Error('Missing the Table panel profile or mount target');
}

if (query.has('hydrate')) {
  hydrate(Fixture, { target, props: { profile }, recover: false });
  target.dataset.hydrated = 'true';
}
else {
  mount(Fixture, { target, props: { profile } });
}
