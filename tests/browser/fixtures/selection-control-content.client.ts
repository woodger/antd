// Mounts the packaged selection controls for label, keyboard, and form checks.
import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import Fixture from './SelectionContentFixtures.svelte';

const target = document.getElementById('root');
if (!target) {
  throw new Error('Missing selection control root');
}

const params = new URLSearchParams(location.search);
const direction = params.get('direction') === 'rtl' ? 'rtl' : 'ltr';
mount(Fixture, { target, props: { direction } });
