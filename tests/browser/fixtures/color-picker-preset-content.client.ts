// Mounts the packaged palette with authored preset headings and a controlled open state.
import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import Fixture from './ColorPickerContentFixtures.svelte';

const target = document.getElementById('root');
if (!target) {
  throw new Error('Missing ColorPicker content root');
}

const params = new URLSearchParams(location.search);
const direction = params.get('direction') === 'rtl' ? 'rtl' : 'ltr';
mount(Fixture, { target, props: { direction } });
