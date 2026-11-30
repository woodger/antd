// Mounts the selected Tabs content and overflow reference case.
import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import Fixture from './TabsContentFixtures.svelte';

const target = document.getElementById('root');
if (!target) {
  throw new Error('Missing Tabs content root');
}

const query = new URLSearchParams(location.search);
mount(Fixture, { target, props: { id: query.get('profile') ?? 'wide-ltr' } });
