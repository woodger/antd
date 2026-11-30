// Mounts the Divider fixture with the reference's direction, placement, and prefix.
import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import Fixture from './DividerContentFixtures.svelte';

const target = document.getElementById('root');
if (!target) {
  throw new Error('Missing Divider content root');
}

const params = new URLSearchParams(location.search);
mount(Fixture, { target, props: { id: params.get('profile') ?? 'start-ltr' } });
