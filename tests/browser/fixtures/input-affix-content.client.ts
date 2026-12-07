import '@woodger/antd/styles.css';
import { hydrate, mount } from 'svelte';
import InputAffixContentFixture from './InputAffixContentFixture.svelte';

const target = document.getElementById('root');
if (!target) {
  throw new Error('Missing composed affix fixture root');
}

const query = new URLSearchParams(location.search);
const group = query.get('group') === 'pickers' ? 'pickers' : 'editors';
const props = { group } as const;
if (query.has('hydrate')) {
  hydrate(InputAffixContentFixture, { target, props, recover: false });
  target.dataset.hydrated = 'true';
}
else {
  mount(InputAffixContentFixture, { target, props });
}
