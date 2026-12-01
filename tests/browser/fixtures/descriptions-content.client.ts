// Mounts the packaged Descriptions or attaches it to the original server-rendered form.
import '@woodger/antd/styles.css';
import { hydrate, mount } from 'svelte';
import Fixture from './DescriptionsContentFixtures.svelte';

const target = document.getElementById('root');
if (!target) {
  throw new Error('Missing Descriptions content fixture root');
}

const query = new URLSearchParams(location.search);
const props = { sample: Number(query.get('case')) };
if (query.has('hydrate')) {
  hydrate(Fixture, { target, props, recover: false });
  target.dataset.hydrated = 'true';
}
else {
  mount(Fixture, { target, props });
}
