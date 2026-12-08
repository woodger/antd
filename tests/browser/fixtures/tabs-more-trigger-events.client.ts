// Mounts or hydrates the More owner against the freshly built package.
import '@woodger/antd/styles.css';
import { hydrate, mount } from 'svelte';
import { tabsMoreTriggerEventProfiles } from '../tabs/tabs-more-trigger-events-driver';
import Fixture from './TabsMoreTriggerEventsFixture.svelte';

const params = new URLSearchParams(location.search);
const profile = tabsMoreTriggerEventProfiles.find(name => name === params.get('profile'));
const target = document.getElementById('root');
if (!profile || !target) {
  throw new Error('Missing Tabs More event profile or fixture root');
}

if (params.has('hydrate')) {
  hydrate(Fixture, { target, props: { profile }, recover: false });
  target.dataset.hydrated = 'true';
}
else {
  mount(Fixture, { target, props: { profile } });
}
