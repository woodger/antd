import '@woodger/antd/styles.css';
import { hydrate } from 'svelte';
import SelectPopupMotionFixtures from './SelectPopupMotionFixtures.svelte';

const target = document.getElementById('root');
if (!target) {
  throw new Error('Missing server-rendered Select motion fixture');
}

target.addEventListener('hydrate-select-motion', () => {
  const caseName = target.dataset.motionCase;
  hydrate(SelectPopupMotionFixtures, { target, recover: false, props: { caseName, initiallyOpen: true } });
  target.dataset.hydrated = 'true';
}, { once: true });
target.dataset.hydrationReady = 'true';
