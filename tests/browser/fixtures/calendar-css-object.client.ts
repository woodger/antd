// Mounts the Calendar style reference from the built package.
import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import CalendarCssObjects from './CalendarCssObjects.svelte';

const target = document.getElementById('root');
if (!target) {
  throw new Error('Missing Calendar style fixture root');
}

mount(CalendarCssObjects, { target });
