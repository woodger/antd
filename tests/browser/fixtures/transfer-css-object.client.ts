// Hydrates the Transfer style fixture through the public package entry point.
import '@woodger/antd/styles.css';
import { hydrate } from 'svelte';
import TransferCssObjects from './TransferCssObjects.svelte';

const target = document.getElementById('root');
if (!target) {
  throw new Error('Missing Transfer style fixture root');
}

hydrate(TransferCssObjects, { target });
target.dataset.hydrated = 'true';
