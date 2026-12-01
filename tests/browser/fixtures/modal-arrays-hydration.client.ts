import '@woodger/antd/styles.css';
import { hydrate } from 'svelte';
import ModalArrayCase from './ModalArrayCase.svelte';
import reference from './ant-design-modal-arrays-reference.json';
import type { ModalArrayProfile } from './modal-arrays.types';

const target = document.getElementById('root');
const name = new URLSearchParams(location.search).get('sample');
const sample = reference.cases.find(item => item.name === name) as ModalArrayProfile | undefined;
if (!target || !sample) {
  throw new Error('Missing Modal arrays hydration fixture');
}

target.addEventListener('hydrate-modal-arrays', () => {
  hydrate(ModalArrayCase, { target, props: { sample, initiallyOpen: true, draft: true }, recover: false });
  target.dataset.hydrated = 'true';
}, { once: true });
target.dataset.hydrationReady = 'true';
