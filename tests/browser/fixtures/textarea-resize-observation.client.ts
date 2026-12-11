// Mounts the observed TextArea from the freshly built public package.
import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import TextAreaResizeObservationFixture from './TextAreaResizeObservationFixture.svelte';

const target = document.getElementById('root');
if (!target) {
  throw new Error('Missing TextArea resize fixture root');
}

const params = new URLSearchParams(location.search);
const profile = params.get('profile') === 'autosize' ? 'autosize' : 'plain';
mount(TextAreaResizeObservationFixture, { target, props: { profile } });
