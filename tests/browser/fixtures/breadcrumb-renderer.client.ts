import '@woodger/antd/styles.css';
import { hydrate, mount } from 'svelte';
import Fixture from './BreadcrumbRendererFixture.svelte';

const target = document.getElementById('root');
if (!target) {
  throw new Error('Missing the Breadcrumb renderer target');
}

if (new URLSearchParams(location.search).has('hydrate')) {
  hydrate(Fixture, { target, recover: false });
  target.dataset.hydrated = 'true';
}
else {
  mount(Fixture, { target });
}
