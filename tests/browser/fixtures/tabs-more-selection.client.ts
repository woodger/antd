// Mounts the live More menu against the freshly built package.
import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import Fixture from './TabsMoreSelectionFixture.svelte';

const target = document.getElementById('root');
if (!target) {
  throw new Error('Missing Tabs More selection fixture root');
}

const params = new URLSearchParams(location.search);
mount(Fixture, { target, props: { custom: params.has('custom') } });
