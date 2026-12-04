import '@woodger/antd/styles.css';
import { hydrate } from 'svelte';
import Fixture from './ImagePreviewContentFixtures.svelte';

const target = document.getElementById('root');
if (!target) {
  throw new Error('Missing the Image preview hydration root');
}

hydrate(Fixture, { target, props: { initialCover: 'configured' }, recover: false });
target.dataset.hydrated = 'true';
