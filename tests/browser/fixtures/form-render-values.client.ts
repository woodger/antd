import '@woodger/antd/styles.css';
import { hydrate, mount } from 'svelte';
import Fixture from './FormRenderValuesFixture.svelte';
import { formRenderProfiles } from '../form/form-render-values-driver';

const target = document.getElementById('root');
if (!target) {
  throw new Error('Missing the Form renderer fixture root');
}

const options = new URLSearchParams(location.search);
const profile = formRenderProfiles.find(item => item === options.get('profile')) ?? 'form';
if (options.has('hydrate')) {
  hydrate(Fixture, { target, props: { profile }, recover: false });
  target.dataset.hydrated = 'true';
}
else {
  mount(Fixture, { target, props: { profile } });
}
