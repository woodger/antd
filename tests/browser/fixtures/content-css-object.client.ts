// Mounts a component style profile from the built package.
import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import ContentCssObjects from './ContentCssObjects.svelte';

const target = document.getElementById('root');
if (!target) {
  throw new Error('Missing component style fixture root');
}

const mode = new URLSearchParams(location.search).keys().next().value;
if (mode !== 'alert' && mode !== 'divider' && mode !== 'divider-line'
  && mode !== 'statistic' && mode !== 'statistic-timer') {
  throw new Error('Missing component style profile');
}

mount(ContentCssObjects, { target, props: { mode } });
