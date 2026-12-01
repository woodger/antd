// Mounts the live Tour style comparisons against the freshly built public package.
import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import TourCssObjects from './TourCssObjects.svelte';

const target = document.getElementById('root');
if (!target) {
  throw new Error('Missing Tour style fixture root');
}

const custom = new URLSearchParams(location.search).has('custom');
mount(TourCssObjects, { target, props: { custom } });
