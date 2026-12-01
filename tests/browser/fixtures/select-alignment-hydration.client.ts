import '@woodger/antd/styles.css';
import { hydrate } from 'svelte';
import SelectAlignmentFixtures from './SelectAlignmentFixtures.svelte';

const target = document.getElementById('root');
if (!target) {
  throw Error('Missing server-rendered alignment fixture');
}

target.addEventListener('hydrate-select-alignment', () => {
  hydrate(SelectAlignmentFixtures, {
    target, recover: false, props: { alignmentName: 'auto-complete-local-direction' }
  });
  target.dataset.hydrated = 'true';
}, { once: true });
target.dataset.hydrationReady = 'true';
