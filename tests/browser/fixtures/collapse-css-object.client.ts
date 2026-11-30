// Mounts the Collapse style profile from the published package entry point.
import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import CollapseCssObjectFixtures from './CollapseCssObjectFixtures.svelte';

const target = document.getElementById('root');
if (!target) {
  throw new Error('Missing Collapse style fixture root');
}
mount(CollapseCssObjectFixtures, { target });
