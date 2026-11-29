import '@woodger/antd/styles.css';
import { hydrate } from 'svelte';
import CascaderMotionFixtures from './CascaderMotionFixtures.svelte';

const target = document.getElementById('root');
if (!target) {
  throw new Error('Missing server-rendered Cascader fixture');
}

target.addEventListener('hydrate-cascader-motion', () => {
  hydrate(CascaderMotionFixtures, { target, recover: false, props: { caseName: 'initial-open' } });
  target.dataset.hydrated = 'true';
}, { once: true });
target.dataset.hydrationReady = 'true';
