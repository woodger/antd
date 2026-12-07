import '@woodger/antd/styles.css';
import { hydrate, mount } from 'svelte';
import Fixture from './FormTooltipIconFixture.svelte';

const target = document.getElementById('root');
if (!target) {
  throw new Error('Missing the Form tooltip icon fixture root');
}

if (new URLSearchParams(location.search).has('hydrate')) {
  hydrate(Fixture, { target, recover: false });
  target.dataset.hydrated = 'true';
}
else {
  mount(Fixture, { target });
}
