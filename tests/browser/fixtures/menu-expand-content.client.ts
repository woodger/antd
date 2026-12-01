// Mounts one expandIcon precedence profile through a public Menu or Dropdown.
import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import Fixture from './MenuExpandContentFixtures.svelte';

const target = document.getElementById('root');
if (!target) {
  throw new Error('Missing Menu expand icon fixture root');
}

const query = new URLSearchParams(location.search);
const props = {
  id: query.get('profile') ?? 'provider',
  dropdown: query.has('dropdown'),
  configured: query.has('configured')
};
mount(Fixture, { target, props });
