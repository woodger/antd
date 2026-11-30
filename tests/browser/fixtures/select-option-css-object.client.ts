// Hydrates filtered option controls through the public package entry point.
import '@woodger/antd/styles.css';
import { hydrate } from 'svelte';
import SelectOptionCssObjects from './SelectOptionCssObjects.svelte';

const root = document.getElementById('root');
const profile = new URLSearchParams(location.search).get('fixture');
if (!root || !profile) {
  throw new Error('Missing Select option style fixture root or profile');
}

hydrate(SelectOptionCssObjects, { target: root, props: { profile } });
root.dataset.hydrated = 'true';
