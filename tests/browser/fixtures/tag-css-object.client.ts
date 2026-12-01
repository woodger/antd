// Hydrates the Tag style reference from the built package and signals readiness.
import '@woodger/antd/styles.css';
import { hydrate, tick } from 'svelte';
import TagCssObjects from './TagCssObjects.svelte';

const target = document.getElementById('root');
if (!target) {
  throw new Error('Missing Tag style fixture root');
}

hydrate(TagCssObjects, { target, recover: false });
await tick();
target.dataset.hydrated = 'true';
