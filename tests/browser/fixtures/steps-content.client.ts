import '@woodger/antd/styles.css';
import { hydrate, mount } from 'svelte';
import StepsContentCase from './StepsContentCase.svelte';
import StepsInlineTooltipFixture from './StepsInlineTooltipFixture.svelte';

const params = new URLSearchParams(location.search);
const target = document.getElementById('root');
if (!target) {
  throw new Error('Missing Steps content fixture root');
}

const profile = params.get('profile');
if (profile === 'inline') {
  mount(StepsInlineTooltipFixture, { target });
}
else {
  const props = { profile: profile === 'timeline' ? 'timeline' : 'steps' } as const;
  if (params.has('hydrate')) {
    hydrate(StepsContentCase, { target, props, recover: false });
    target.dataset.hydrated = 'true';
  }
  else {
    mount(StepsContentCase, { target, props });
  }
}
