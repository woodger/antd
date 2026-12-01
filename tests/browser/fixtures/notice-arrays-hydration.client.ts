import '@woodger/antd/styles.css';
import { hydrate } from 'svelte';
import NoticeArrayCase from './NoticeArrayCase.svelte';
import reference from './ant-design-notice-arrays-reference.json';
import type { NoticeArrayProfile } from './notice-arrays.types';

const target = document.getElementById('root');
const name = new URLSearchParams(location.search).get('sample');
const sample = reference.cases.find(item => item.name === name) as NoticeArrayProfile | undefined;
if (!target || !sample) {
  throw new Error('Missing notice hydration fixture');
}

target.addEventListener('hydrate-notice-arrays', () => {
  hydrate(NoticeArrayCase, { target, props: { sample, initiallyOpen: true }, recover: false });
  target.dataset.hydrated = 'true';
}, { once: true });
target.dataset.hydrationReady = 'true';
