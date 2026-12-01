// Mounts a Rate whose character changes without replacing the rating control.
import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import Fixture from './RateCharacterFixtures.svelte';

const target = document.getElementById('root');
if (!target) {
  throw new Error('Missing Rate character root');
}

const params = new URLSearchParams(location.search);
const direction = params.get('profile') === 'rtl' ? 'rtl' : 'ltr';
mount(Fixture, { target, props: { direction } });
