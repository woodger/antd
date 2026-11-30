// Mounts the Mentions option style case through the public package entry point.
import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import MentionsOptionCssObjects from './MentionsOptionCssObjects.svelte';

const root = document.getElementById('root');
if (!root) {
  throw new Error('Missing Mentions option style fixture root');
}

mount(MentionsOptionCssObjects, { target: root });
