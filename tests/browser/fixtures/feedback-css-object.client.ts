// Mounts a feedback component and its provider through the public package.
import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import FeedbackCssObjects from './FeedbackCssObjects.svelte';

const target = document.getElementById('root');
if (!target) {
  throw new Error('Missing feedback style fixture root');
}

const params = new URLSearchParams(location.search);
const mode = params.has('empty') ? 'empty' : params.has('result') ? 'result'
  : params.has('spin-nested') ? 'spin-nested' : 'spin';
mount(FeedbackCssObjects, { target, props: { mode } });
