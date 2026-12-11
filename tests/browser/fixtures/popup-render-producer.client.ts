import '@woodger/antd/styles.css';
import { hydrate } from 'svelte';
import { popupProducerProfiles } from '../popup-render-producer-driver';
import Fixture from './PopupRenderProducerFixture.svelte';

const target = document.getElementById('root');
const query = new URLSearchParams(location.search);
const profile = popupProducerProfiles.find(name => name === query.get('profile'));
if (!target || !profile) {
  throw new Error('Missing the popup producer profile or hydration target');
}

hydrate(Fixture, { target, props: { profile }, recover: false });
target.dataset.hydrated = 'true';
