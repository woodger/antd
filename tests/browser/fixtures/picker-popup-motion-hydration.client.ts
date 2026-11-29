import '@woodger/antd/styles.css';
import { hydrate } from 'svelte';
import PickerPopupMotionFixtures from './PickerPopupMotionFixtures.svelte';

const target = document.getElementById('root');
if (!target) {
  throw Error('Missing the server-rendered picker motion fixture');
}

target.addEventListener('hydrate-picker-motion', () => {
  const caseName = target.dataset.motionCase;
  hydrate(PickerPopupMotionFixtures, {
    target, recover: false, props: { caseName, initiallyOpen: true }
  });
  target.dataset.hydrated = 'true';
}, { once: true });
target.dataset.hydrationReady = 'true';
