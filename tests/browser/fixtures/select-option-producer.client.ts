import '@woodger/antd/styles.css';
import { hydrate, mount } from 'svelte';
import { optionProducerProfiles } from '../select/select-option-producer-driver';
import SelectOptionProducerFixture from './SelectOptionProducerFixture.svelte';

const options = new URLSearchParams(location.search);
const profile = optionProducerProfiles.find(entry => entry.id === options.get('case'));
const target = document.getElementById('root');
if (!profile || !target) {
  throw new Error('Missing the option producer profile or mount target');
}

const props = { profile };

if (options.has('hydrate')) {
  hydrate(SelectOptionProducerFixture, { target, props, recover: false });
  target.dataset.hydrated = 'true';
}
else {
  mount(SelectOptionProducerFixture, { target, props });
}
