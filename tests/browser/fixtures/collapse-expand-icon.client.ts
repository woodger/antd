import '@woodger/antd/styles.css';
import { hydrate, mount } from 'svelte';
import CollapseExpandIconFixture from './CollapseExpandIconFixture.svelte';

const options = new URLSearchParams(location.search);
const target = document.getElementById('root');
if (!target) {
  throw new Error('Missing the Collapse renderer fixture root');
}

if (options.has('hydrate')) {
  hydrate(CollapseExpandIconFixture, {
    target, props: { initial: 'button', iconOnly: true }, recover: false
  });
  target.dataset.hydrated = 'true';
}
else {
  mount(CollapseExpandIconFixture, { target });
}
