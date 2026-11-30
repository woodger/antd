// Mounts the selected Card, Meta, Grid, and header Tabs reference case.
import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import Fixture from './CardContentFixtures.svelte';

const target = document.getElementById('root');
if (!target) {
  throw new Error('Missing Card content root');
}

const query = new URLSearchParams(location.search);
mount(Fixture, { target, props: { id: query.get('profile') ?? 'card-ltr' } });
