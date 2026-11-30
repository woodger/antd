// Mounts the notice fixture inside a blank browser fixture document.
import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import NoticeCssObjectFixtures from './NoticeCssObjectFixtures.svelte';

const target = document.getElementById('root');
if (!target) throw new Error('Missing notice style fixture target');

const params = new URLSearchParams(location.search);
const kind = params.has('message') ? 'message' : 'notification';
mount(NoticeCssObjectFixtures, { target, props: { kind } });
