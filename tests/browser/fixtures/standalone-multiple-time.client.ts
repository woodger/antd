// Mounts the public standalone TimePicker with an array of times.
import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import Fixture from './StandaloneMultipleTimeFixtures.svelte';

const target = document.getElementById('root');
if (!target) {
  throw new Error('Missing multiple TimePicker fixture root');
}

const query = new URLSearchParams(location.search);
const controlled = query.has('controlled');
document.documentElement.dir = controlled ? 'rtl' : 'ltr';
mount(Fixture, { target, props: { controlled } });
