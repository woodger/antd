// Hydrates the popup fixture after the browser test has focused the server-rendered trigger.
import '@woodger/antd/styles.css';
import { hydrate } from 'svelte';
import Fixture from './PopupFormContextFixtures.svelte';

const target = document.getElementById('root');
if (!target) {
  throw new Error('Missing popup Form context fixture root');
}

const params = new URLSearchParams(location.search);
target.addEventListener('hydrate-popup-form', () => {
  const profile = params.get('profile') ?? 'tooltip';
  hydrate(Fixture, { target, props: { profile }, recover: false });
  target.dataset.hydrated = 'true';
}, { once: true });
target.dataset.hydrationReady = 'true';
