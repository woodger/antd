import '@woodger/antd/styles.css';
import { hydrate, mount } from 'svelte';
import Fixture from './ConfigTooltipUniqueFixture.svelte';

const target = document.getElementById('root');
if (!target) {
  throw new Error('Missing the ConfigProvider tooltip fixture root');
}

const query = new URLSearchParams(location.search);
if (query.has('hydrate')) {
  target.addEventListener('hydrate-config-tooltip-unique', () => {
    hydrate(Fixture, { target, props: { mode: 'toggle', initialUnique: true }, recover: false });
    target.dataset.hydrated = 'true';
  }, { once: true });
  target.dataset.hydrationReady = 'true';
}
else {
  const mode = query.get('mode') === 'scopes' ? 'scopes' : 'toggle';
  mount(Fixture, { target, props: { mode } });
}
