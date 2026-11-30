// Runs a public Cascader fixture with either a new or an already rendered root.
import '@woodger/antd/styles.css';
import { hydrate, mount } from 'svelte';
import CascaderContentFixtures from './CascaderContentFixtures.svelte';

const target = document.getElementById('root');
if (!target) {
  throw new Error('Missing Cascader fixture root');
}

const query = new URLSearchParams(location.search);
const profile = query.get('mode');
const mode = profile === 'multiple' || profile === 'panel' ? profile : 'single';
document.documentElement.dir = mode === 'single' ? 'ltr' : 'rtl';

if (query.has('hydrate')) {
  target.addEventListener('hydrate-cascader-content', () => {
    hydrate(CascaderContentFixtures, { target, props: { mode, initialOpen: true }, recover: false });
    target.dataset.hydrated = 'true';
  }, { once: true });
  target.dataset.hydrationReady = 'true';
}
else {
  mount(CascaderContentFixtures, { target, props: { mode } });
}
