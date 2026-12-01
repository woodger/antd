import '@woodger/antd/styles.css';
import { hydrate } from 'svelte';
import OverlayContentCase from './OverlayContentCase.svelte';
import reference from './ant-design-overlay-content-reference.json';
import type { OverlayContentProfile } from './overlay-content.types';

const target = document.getElementById('root');
const name = new URLSearchParams(location.search).get('sample');
const sample = reference.cases.find(item => item.name === name) as OverlayContentProfile | undefined;
if (!target || !sample) {
  throw new Error('Missing overlay hydration fixture');
}

target.addEventListener('hydrate-overlay-content', () => {
  hydrate(OverlayContentCase, { target, props: { sample }, recover: false });
  target.dataset.hydrated = 'true';
}, { once: true });
target.dataset.hydrationReady = 'true';
