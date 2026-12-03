import '@woodger/antd/styles.css';
import { hydrate, mount } from 'svelte';
import StepsContentCase from './StepsContentCase.svelte';

const params = new URLSearchParams(location.search);
const profile = params.get('profile') === 'timeline' ? 'timeline' : 'steps';
const target = document.getElementById('root');
if (!target) {
  throw new Error('Missing Steps content fixture root');
}

const props = { profile } as const;
if (params.has('hydrate')) {
  hydrate(StepsContentCase, { target, props, recover: false });
  target.dataset.hydrated = 'true';
}
else {
  mount(StepsContentCase, { target, props });
}
