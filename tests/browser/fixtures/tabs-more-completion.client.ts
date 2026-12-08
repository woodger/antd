// Mounts or strictly hydrates the Tabs More scenario against the built package.
import '@woodger/antd/styles.css';
import { hydrate, mount } from 'svelte';
import { tabsMoreCompletionProfiles } from '../tabs/tabs-more-completion-driver';
import Fixture from './TabsMoreCompletionFixture.svelte';

const params = new URLSearchParams(location.search);
const profile = tabsMoreCompletionProfiles.find(name => name === params.get('profile'));
const target = document.getElementById('root');
if (!profile || !target) {
  throw new Error('Missing Tabs More profile or fixture root');
}

if (params.has('hydrate')) {
  hydrate(Fixture, { target, props: { profile }, recover: false });
  target.dataset.hydrated = 'true';
}
else {
  mount(Fixture, { target, props: { profile } });
}
