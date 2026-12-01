import '@woodger/antd/styles.css';
import { hydrate } from 'svelte';
import SplitterPanelFixtures from './SplitterPanelFixtures.svelte';

const target = document.getElementById('root');
if (!target) {
  throw new Error('Missing server-rendered splitter fixture');
}

// Leave time for edits made before hydration to exercise the existing editor nodes.
target.addEventListener('hydrate-splitter-panels', () => {
  hydrate(SplitterPanelFixtures, { target, recover: false });
  target.dataset.hydrated = 'true';
}, { once: true });
target.dataset.hydrationReady = 'true';
