// Hydrates the measured Rate and Segmented styles from the built package.
import '@woodger/antd/styles.css';
import { hydrate, tick } from 'svelte';
import RateSegmentedCssObjects from './RateSegmentedCssObjects.svelte';

const target = document.getElementById('root');
if (!target) {
  throw new Error('Missing Rate and Segmented style fixture root');
}

hydrate(RateSegmentedCssObjects, { target, recover: false });
await tick();
target.dataset.hydrated = 'true';
